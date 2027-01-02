// A camera's live view over WebRTC, the way Home Assistant's own app does it. Google Nest cameras offer nothing else: their still picture is only a placeholder.
// The video goes from Google (or Home Assistant) straight to the browser. Home Assistant only passes the first messages.
import { tooMany, turnsFrom } from './camturns.js'

const START_LIMIT = 20000
const turns = turnsFrom({ store: { getItem: k => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) } })
addEventListener('pagehide', () => turns.left())

// limited: a Nest camera, which has to wait its turn. tell gets the state, and while it waits the seconds left.
export function liveView(conn, id, video, tell, limited = true) {
  const me = {}; let leave = null, pc = null, unsub = null, turn = 0, timer, tries = 0, state = 'idle'
  const set = (to, more) => { state = to; tell(to, more) }
  const close = () => {
    turn++; clearTimeout(timer); leave?.(); leave = null; turns.closed(me)
    unsub?.then(end => end()).catch(() => {}); unsub = null
    if (pc) { pc.ontrack = pc.oniceconnectionstatechange = pc.onicecandidate = null; pc.close(); pc = null }
    video.srcObject = null
  }
  const begin = first => {
    if (!limited) return connect()
    leave = turns.ask(() => { leave = null; set('starting'); connect() }, seconds => set('waiting', seconds), first)
  }
  // Asked too often: that says nothing about this camera, so it waits for its next turn. Anything else gets one more try by itself, and after that it waits for the person.
  const fail = words => {
    close()
    if (limited && tooMany(words)) { turns.refused(); begin() }
    else if (tries++ < 1) { set('starting'); timer = setTimeout(begin, 5000) } else set('failed')
  }
  const play = () => video.play().catch(e => { if (e.name === 'NotAllowedError' && pc) { clearTimeout(timer); set('tap') } })

  async function connect() {
    const mine = ++turn, current = () => mine === turn
    timer = setTimeout(() => { if (current()) fail() }, START_LIMIT)
    try {
      const setup = await conn.sendMessagePromise({ type: 'camera/webrtc/get_client_config', entity_id: id })
      if (!current()) return
      const link = pc = new RTCPeerConnection(setup.configuration), stream = new MediaStream(), waiting = []
      let session = null
      const pass = c => conn.sendMessagePromise({ type: 'camera/webrtc/candidate', entity_id: id, session_id: session, candidate: c.toJSON() }).catch(() => {})
      link.onicecandidate = e => { if (e.candidate?.candidate) { if (session) pass(e.candidate); else waiting.push(e.candidate) } }
      link.ontrack = e => { stream.addTrack(e.track); if (video.srcObject !== stream) video.srcObject = stream; play() }
      link.oniceconnectionstatechange = () => { if (current() && link.iceConnectionState === 'failed') fail() }
      if (setup.dataChannel) link.createDataChannel(setup.dataChannel)
      // Google needs sound before picture, both receive only.
      link.addTransceiver('audio', { direction: 'recvonly' }); link.addTransceiver('video', { direction: 'recvonly' })
      await link.setLocalDescription(await link.createOffer())
      if (!current()) return
      // After a dropped connection this offer is worthless, so it must not be sent again by itself.
      unsub = conn.subscribeMessage(async m => {
        if (!current()) return
        try {
          if (m.type === 'session') { session = m.session_id; waiting.splice(0).forEach(pass) }
          else if (m.type === 'answer') { if (limited) turns.opened(me); await link.setRemoteDescription({ type: 'answer', sdp: m.answer }) }
          else if (m.type === 'candidate') await link.addIceCandidate(m.candidate)
          else if (m.type === 'error') fail(m.message)
        } catch { if (current()) fail() }
      }, { type: 'camera/webrtc/offer', entity_id: id, offer: link.localDescription.sdp }, { resubscribe: false })
      await unsub
    } catch (e) { if (current()) fail(e?.message) }
  }
  video.addEventListener('playing', () => { if (pc) { clearTimeout(timer); tries = 0; set('live') } })
  return {
    get state() { return state },
    // A short wait, so flipping through rooms doesn't start every camera on the way.
    start(wait = 400, first = false) { close(); tries = 0; set('starting'); timer = setTimeout(begin, wait, first) },
    stop(why = 'idle') { close(); set(why) },
    play,
  }
}

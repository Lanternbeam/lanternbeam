// A camera's live view over WebRTC, the way Home Assistant's own app does it. Google Nest cameras offer nothing else: their still picture is only a placeholder.
// The video goes from Google (or Home Assistant) straight to the browser. Home Assistant only passes the first messages.
const START_LIMIT = 20000

export function liveView(conn, id, video, tell) {
  let pc = null, unsub = null, turn = 0, timer, tries = 0, state = 'idle'
  const set = to => { state = to; tell(to) }
  const close = () => {
    turn++; clearTimeout(timer)
    unsub?.then(end => end()).catch(() => {}); unsub = null
    if (pc) { pc.ontrack = pc.oniceconnectionstatechange = pc.onicecandidate = null; pc.close(); pc = null }
    video.srcObject = null
  }
  // One more try by itself. Google allows few starts per minute, so after that it waits for the person.
  const fail = () => { close(); if (tries++ < 1) { set('starting'); timer = setTimeout(connect, 5000) } else set('failed') }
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
          else if (m.type === 'answer') await link.setRemoteDescription({ type: 'answer', sdp: m.answer })
          else if (m.type === 'candidate') await link.addIceCandidate(m.candidate)
          else if (m.type === 'error') fail()
        } catch { if (current()) fail() }
      }, { type: 'camera/webrtc/offer', entity_id: id, offer: link.localDescription.sdp }, { resubscribe: false })
      await unsub
    } catch { if (current()) fail() }
  }
  video.addEventListener('playing', () => { if (pc) { clearTimeout(timer); tries = 0; set('live') } })
  return {
    get state() { return state },
    // A short wait, so flipping through rooms doesn't start every camera on the way.
    start(wait = 400) { close(); tries = 0; set('starting'); timer = setTimeout(connect, wait) },
    stop(why = 'idle') { close(); set(why) },
    play,
  }
}

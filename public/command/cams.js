// Live cameras. Every camera on the page plays at the same time, and one that is pressed grows while the others keep playing.
import { live } from '/command/live.js'
import { el, icon, say } from '/command/ui.js'
import { picture } from '/command/controls.js'
import { isDown, nameOf } from '/model.js'
import { liveView } from '/camera.js'

// It stops when the page is left, hidden, or nobody has touched it for a while, because Google limits live views and some cameras run on a battery.
const IDLE_STOP = 15 * 60000, cameras = new Map(), kinds = new Map(); let touched = Date.now(), large = null
for (const kind of ['pointerdown', 'keydown', 'wheel']) addEventListener(kind, () => { touched = Date.now() }, { passive: true })
const SAYS = { starting: 'Starting the live view', failed: 'The live view didn’t start. The camera may be off or busy.', idle: '', paused: 'Paused after 15 minutes without use.', tap: 'Your browser is holding the video back.', live: '', down: 'Not responding' }, PRESS = { waiting: 'This one first', failed: 'Try again', paused: 'Keep watching', tap: 'Play' }
const waits = s => s > 1 ? `Starts in ${s} seconds. Google allows only a few a minute.` : SAYS.starting
// Ending a view and starting it again costs two of those, so a view that was just left plays on for a minute in case someone comes back.
const KEEP = 60000

export function cameraView(id) {
  let cam = cameras.get(id)
  if (cam) { cam.left = 0; if (cam.view.state === 'live') setTimeout(cam.view.play); return cam.node }
  const name = nameOf(live.states[id]), video = el('video', { muted: true, autoplay: true, playsInline: true, hidden: true, 'aria-label': `Live view, ${name}` }), said = el('p'), still = el('div', { className: 'still' })
  const press = el('button', { type: 'button', className: 'btn', onclick: () => { touched = Date.now(); if (cam.view.state === 'tap') cam.view.play(); else if (['failed', 'waiting'].includes(cam.view.state)) cam.view.start(0, true); live.paint() } }), over = el('div', { className: 'over' }, icon('cctv'), said, press)
  const grow = el('button', { type: 'button', className: 'grow', onclick: () => { large = large === id ? null : id; for (const [other, c] of cameras) c.size(large === other) } }, el('span', { textContent: name }))
  video.setAttribute('muted', '')
  const show = (words, label = '') => { say(said, words); say(press, label); press.hidden = !label; over.hidden = !words && !label }
  cam = { left: 0, tick: null, node: el('figure', { className: 'cam' }, video, still, over, grow), size: on => { cam.node.classList.toggle('large', on); grow.setAttribute('aria-pressed', String(on)); grow.setAttribute('aria-label', `${on ? 'Make smaller' : 'Make larger'}: ${name}`) }, view: liveView(live.conn, id, video, (state, seconds) => show(state === 'waiting' ? waits(seconds) : SAYS[state], PRESS[state]), live.reg?.entities.find(e => e.entity_id === id)?.platform === 'nest') }
  cameras.set(id, cam); cam.size(large === id); show(SAYS.starting)
  const tick = () => {
    const now = cam.view.state
    if (isDown(live.states[id])) { if (now !== 'down') cam.view.stop('down') }
    else if (Date.now() - touched > IDLE_STOP) { if (['live', 'idle', 'down', 'waiting'].includes(now)) cam.view.stop('paused') }
    else if (['idle', 'down', 'paused'].includes(now) && live.online && !document.hidden) cam.view.start()
  }
  const begin = kind => {
    if (kind === 'live') { video.hidden = false; cam.tick = tick; return }
    // The picture keeps its own painter, because this view can outlast a redraw of the page.
    const own = [], add = live.onPaint; live.onPaint = f => own.push(f); const img = picture(id, name, true); live.onPaint = add
    img.addEventListener('load', () => show('')); img.addEventListener('error', () => show('No picture right now. Trying again.'))
    still.append(img); cam.tick = () => { own.forEach(f => f()); if (isDown(live.states[id])) show(SAYS.down) }
  }
  if (kinds.has(id)) begin(kinds.get(id))
  else live.conn.sendMessagePromise({ type: 'camera/capabilities', entity_id: id }).then(c => c.frontend_stream_types.includes('web_rtc') ? 'live' : 'still', () => 'still').then(kind => { kinds.set(id, kind); begin(kind); live.paint() })
  return cam.node
}
export const tickCameras = () => { for (const cam of cameras.values()) if (cam.node.isConnected) cam.tick?.() }
// A redraw puts the same video back, so it isn't restarted. One that stays off the page is ended.
export function leftCameras() {
  const end = (after, which) => setTimeout(() => { for (const [id, cam] of cameras) if (!cam.node.isConnected && cam.left && Date.now() - cam.left >= after && which(cam.view.state)) { cam.view.stop(); cameras.delete(id) } }, after + 100)
  for (const cam of cameras.values()) if (!cam.node.isConnected) cam.left ||= Date.now()
  end(3000, state => state !== 'live'); end(KEEP, () => true)
}
// After the connection was lost, every view starts again.
export const restartCameras = () => { for (const cam of cameras.values()) if (cam.view.state !== 'idle') cam.view.stop() }
let hiding
document.addEventListener('visibilitychange', () => {
  clearTimeout(hiding)
  if (document.hidden) hiding = setTimeout(() => { for (const cam of cameras.values()) if (['starting', 'waiting', 'live', 'tap'].includes(cam.view.state)) cam.view.stop() }, KEEP)
  else { touched = Date.now(); live.paint?.() }
})

// The 3D Map tab, for every look: the home from above with its devices, moving in to a room, and placing devices for administrators. Each look gives it what it needs, in `home`.
import { icon } from '/mapview.js'
import { pressOf, thingNow } from './map.js'
import * as h from './house3d.js'
import { roomsFor } from './maphelp.js'
import { showHelp } from './maphelpview.js'

// What is open now. It outlasts a redraw of the page, and so does the drawing, which takes a moment to make.
const now = { place: null, setup: false }, START = { az: innerWidth < 700 ? 9 : 20, el: 45 }, at = { ...START, x: 0, d: 0, zoom: 1 }, goal = { ...at }
let drawn = null, area = null
export const openAt = id => { area = id || null; now.place = null; now.setup = false }
export const placeNow = () => area

export function house3dPage(home) {
  const { el, say, onPaint } = home, admin = home.admin(), house = home.house(), btn = home.btn || '', press = (words, onclick, more = {}) => el('button', { type: 'button', className: btn, textContent: words, onclick, ...more })
  const title = home.title, file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const [f] = file.files; file.value = ''; if (f) load(f) } })
  if (!admin) now.setup = false
  async function load(f) {
    const next = f.size < 400000 && h.unpacked(await f.text())
    if (!next) return home.notice('That file is not a 3D map.')
    if (home.house() && !await home.ask('Replace the 3D map that is here now with the one in the file?', 'Replace it')) return
    try { const { house: kept } = await home.post('save', { house: next }); if (!kept) throw new Error('Not kept'); home.keep(kept); area = now.place = null; home.build() } catch { home.notice('The 3D map in that file was not accepted, so nothing was changed.') }
  }
  if (!house) return [el('div', { className: home.top }, title), el('section', { className: 'panel card h3-none' }, el('h2', { textContent: house === undefined ? 'The 3D map could not be loaded' : 'See your home in 3D' }), el('p', { className: 'sum soft', textContent: house === undefined ? 'Refresh the page to try again.' : admin ? 'Load a file that describes your home. Claude can make one from photos of your rooms. It is kept with this page’s settings, and only people who sign in here can see it.' : 'An administrator can add a 3D map here.' }), admin && house === null ? press('Load a 3D map', () => file.click(), { className: `${btn} go` }) : null, admin && house === null ? press('How to make one', () => showHelp({ el, btn, rooms: () => roomsFor(home.rooms(), home.states(), home.reg(), home.kit(), home.map()) }, 'map3d')) : null, file)]

  const rooms = new Map(home.rooms().map(r => [r.id, r])), roomOf = p => rooms.get(p.area) || { id: p.area, name: p.name, controls: [], scenes: [], readings: [], more: [], cameras: [] }
  const devices = () => h.devicesOn(home.house(), home.rooms(), home.states(), home.reg(), home.kit(), home.map())
  if (area && now.place === null) { const p = house.rooms.findIndex(r => r.area === area); if (p < 0) area = null; else now.place = p }
  let things = devices(), onStage = [], keepFrom = 0, scene = null, queued = 0, saving = false, wanted = null

  const stage = el('div', { className: 'h3-stage' }), marks = el('div', { className: 'h3-marks' }), side = el('div', { className: 'map-side h3-side' }), wait = el('p', { className: 'h3-wait', role: 'status', textContent: 'Building your home…' })
  const tilt = [[30, '30°'], [45, '45°'], [90, 'Top']].map(([v, name]) => press(name, () => { goal.el = v; tilted(); kick() }, { 'aria-label': v === 90 ? 'Look straight down' : `Look from ${v} degrees`, 'data-v': v }))
  const tilted = () => tilt.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === goal.el)))
  const whole = press('Whole floor', () => go(null)), bar = el('div', { className: 'h3-bar', role: 'group', 'aria-label': 'View' }, ...tilt, press('↺', () => { goal.az -= 90; kick() }, { 'aria-label': 'Turn left' }), press('↻', () => { goal.az += 90; kick() }, { 'aria-label': 'Turn right' }), whole)
  stage.append(marks, wait, bar); tilted()

  // ---- The view
  const aim = () => { const p = now.place === null ? null : home.house().rooms[now.place], [x0, d0, x1, d1] = house.bounds; Object.assign(goal, p ? { x: p.at[0], d: p.at[1], zoom: Math.max(1.3, Math.min(x1 - x0, d1 - d0) / p.size) } : { x: (x0 + x1) / 2, d: (d0 + d1) / 2, zoom: 1 }) }
  const kick = () => { if (!queued && scene) queued = requestAnimationFrame(frame) }
  function frame() {
    queued = 0; if (!stage.isConnected || !scene) return
    let moving = false; const calm = home.calm?.() || matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const k in at) { const left = goal[k] - at[k]; if (Math.abs(left) > .002) { at[k] += calm ? left : left * .17; moving = true } else at[k] = goal[k] }
    scene.look(at); scene.draw()
    for (const node of marks.children) { const [x, y] = scene.spot(node.spot); node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)` }
    if (moving) kick()
  }
  const fit = () => { if (scene && stage.clientWidth) { scene.size(stage.clientWidth, stage.clientHeight); kick() } }
  new ResizeObserver((_, seen) => { if (stage.isConnected) fit(); else seen.disconnect() }).observe(stage)
  async function show() {
    const key = `${home.look}|${JSON.stringify([house.bounds, house.corners, house.parts, house.rooms])}`
    if (drawn?.key !== key) {
      try { const { openScene } = await import('./house3dscene.js'); if (drawn?.key !== key) { drawn?.scene.close(); drawn = null; drawn = { key, scene: openScene(house, home.look) } } }
      catch { say(wait, 'This browser can’t draw in 3D. The rooms still work from the list.'); stage.classList.add('flat'); return }
    }
    if (!stage.isConnected) return
    scene = drawn.scene; wait.hidden = true; stage.prepend(scene.canvas); scene.canvas.setAttribute('aria-hidden', 'true'); onStage.forEach(f => f()); fit()
  }
  // Dragging turns the home and two fingers zoom. A press on the floor opens the room there.
  const fingers = new Map(); let apart = 0, dragged = 0
  const spotOf = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
  const zoom = by => { goal.zoom = Math.max(.7, Math.min(8, goal.zoom * by)); kick() }
  stage.addEventListener('pointerdown', e => { if (e.button || e.target !== scene?.canvas) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); stage.setPointerCapture(e.pointerId); apart = 0; if (fingers.size === 1) dragged = 0 })
  stage.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId); if (!was) return
    dragged += Math.hypot(e.clientX - was[0], e.clientY - was[1]); if (fingers.size === 1 && dragged > 5) { goal.az -= (e.clientX - was[0]) * .4; at.az = goal.az }
    fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const [a, b] = [...fingers.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) zoom(n / apart); apart = n } kick()
  })
  const lift = e => { const one = fingers.size === 1 && fingers.has(e.pointerId); fingers.delete(e.pointerId); apart = 0; if (one && dragged <= 5 && e.type === 'pointerup' && !now.setup) { const on = scene.under(...spotOf(e)), p = on ? h.nearest(house, on, null, 1.1) : -1; if (p >= 0) go(p) } }
  stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift)
  stage.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * .006)) } }, { passive: false })

  function go(place) {
    now.place = place; area = place === null ? null : house.rooms[place].area; if (area && !now.setup) home.note?.(house.rooms[place].name)
    home.address(area); aim(); drawMarks(); drawSide(); home.paint(); kick(); (place === null ? null : side.querySelector('h2'))?.focus({ preventScroll: true })
  }

  // ---- Devices and names on it
  function save(next) {
    home.keep(next); wanted = next; if (saving) return; saving = true
    const step = async () => { while (wanted) { const sent = wanted; wanted = null; if (!(await home.post('save', { house: sent })).house) throw new Error('Not kept') } }
    step().catch(async () => { wanted = null; await home.reload(); home.build(); home.notice('That change to the 3D map was not saved. Try again.') }).finally(() => { saving = false })
  }
  const small = () => stage.clientWidth < 640
  function marker(t) {
    const says = el('span', { className: 'says', textContent: t.name }), node = el('button', { type: 'button', className: `mark-on is-${t.kind}` }, icon(t.kind), says); node.spot = t.at
    if (now.place !== null && t.place === now.place) node.classList.add('here')
    if (now.setup) {
      node.setAttribute('aria-label', `Move ${t.name}`)
      const move = ([x, d]) => { const [x0, d0, x1, d1] = house.bounds; node.spot = t.at = [Math.max(x0 - 6, Math.min(x1 + 6, x)), Math.max(d0 - 6, Math.min(d1 + 6, d)), t.at[2]]; kick() }
      node.addEventListener('pointerdown', e => { if (e.button || !scene) return; e.preventDefault(); e.stopPropagation(); node.setPointerCapture(e.pointerId); node.classList.add('held'); let moved = false; const was = t.at
        const drag = n => { moved = true; const on = scene.under(...spotOf(n), t.at[2]); if (on) move(on) }, end = n => { for (const k of ['pointerup', 'pointercancel']) node.removeEventListener(k, end); node.removeEventListener('pointermove', drag); node.classList.remove('held'); if (moved && n.type === 'pointerup') save(h.withSpot(home.house(), t.id, t.at)); else { node.spot = t.at = was; kick() } }
        node.addEventListener('pointermove', drag); node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end) })
      node.addEventListener('keydown', e => { const by = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, .25], ArrowDown: [0, -.25] }[e.key]; if (by) { e.preventDefault(); move([t.at[0] + by[0], t.at[1] + by[1]]); save(h.withSpot(home.house(), t.id, t.at)) } })
      return node
    }
    node.addEventListener('click', () => {
      // Too small to press one by one on a phone, so there a press opens the room first.
      if (now.place === null && small()) return go(t.place)
      const act = !home.viewOnly() && pressOf(t, home.states())
      if (act) home.send(t.id, act.control, act.service); else if (now.place !== t.place) go(t.place); else if (t.kind === 'printer') home.open('printers'); else side.querySelector(t.kind === 'camera' ? '.camera,.cam' : 'h2')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    let seen = ''
    onStage.push(() => { const v = thingNow(t, home.states()), key = JSON.stringify(v); if (key === seen) return; seen = key; for (const k of ['on', 'alert', 'down', 'waiting']) node.classList.toggle(k, !!v[k]); node.classList.toggle('sees', t.kind === 'motion' && v.on); node.title = [t.name, v.says].filter(Boolean).join(': '); node.setAttribute('aria-label', node.title) })
    return node
  }
  const litIn = place => h.lightsAt(things, place).filter(id => home.states()[id]?.state === 'on').length
  function drawMarks() {
    onStage = []; things = devices(); stage.classList.toggle('near', now.place !== null && !now.setup); stage.classList.toggle('setup', now.setup); whole.hidden = now.place === null
    const names = house.rooms.map((r, i) => { const b = el('button', { type: 'button', className: `tag${i === now.place ? ' here' : ''}`, 'aria-label': `Move in to ${r.name}`, onclick: () => go(i) }, el('span', { textContent: r.name })); b.spot = [...r.at, 1]; return b })
    marks.replaceChildren(...now.setup ? [] : names, ...things.map(marker)); let was = ''
    onStage.push(() => { if (!scene) return; const lit = house.rooms.map((_, i) => litIn(i) > 0), key = lit.join(); if (key === was) return; was = key; lit.forEach((on, i) => scene.lamp(i, on)); kick() })
    onStage.forEach(f => f()); kick()
  }

  // ---- Beside it
  function drawSide() {
    home.forget(keepFrom); const p = now.place === null ? null : house.rooms[now.place]
    if (now.setup) side.replaceChildren(el('section', { className: 'panel card' }, el('h2', { textContent: 'Place your devices' }), el('p', { className: 'sum soft', textContent: 'Drag each device to where it is. The arrow keys move it too. It is saved as you go.' }), el('div', { className: 'map-tools h3-tools' }, press('Done', () => { now.setup = false; again() }, { className: `${btn} go` }), press('Save a copy', copyOut), press('Load another', () => file.click()), press('Remove the 3D map', remove)), file))
    else if (p) { const view = home.roomView(roomOf(p)); view.querySelector('h2')?.setAttribute('tabindex', '-1'); side.replaceChildren(view) }
    else side.replaceChildren(el('section', { className: 'panel card floor-rooms' }, el('h2', { textContent: 'Rooms' }), el('ul', {}, ...house.rooms.map((r, i) => { const note = el('small', { className: 'note' }); onPaint(() => { const n = litIn(i), here = things.filter(t => t.place === i), wrong = here.filter(t => thingNow(t, home.states()).alert).length; say(note, [n && `${n} light${n > 1 ? 's' : ''} on`, wrong && `${wrong} need${wrong > 1 ? '' : 's'} a look`].filter(Boolean).join(', ') || (here.length ? 'Quiet' : 'No devices')) }); return el('li', {}, el('button', { type: 'button', onclick: () => go(i) }, el('span', { className: 'who' }, el('b', { className: 'name', textContent: r.name }), note))) }))), ...admin ? [el('div', { className: 'map-tools h3-tools' }, press('Place devices', () => { now.setup = true; again() }))] : [])
    home.leftCameras()
  }
  const again = () => { drawMarks(); drawSide(); home.paint() }
  const copyOut = () => { const url = URL.createObjectURL(new Blob([h.packed(home.house())], { type: 'application/json' })); el('a', { href: url, download: 'home-3d-map.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000) }
  async function remove() { if (!await home.ask('Remove the 3D map, with the places of its devices?', 'Remove it')) return; try { await home.post('save', { house: null }); home.keep(null); now.setup = false; area = now.place = null; home.build() } catch { home.notice('The 3D map was not removed. Try again.') } }

  onPaint(() => onStage.forEach(f => f())); keepFrom = home.marked(); aim(); if (!drawn) Object.assign(at, goal); drawMarks(); drawSide(); queueMicrotask(show)
  document.onkeydown = e => { if (e.key === 'Escape' && stage.isConnected && now.place !== null && !document.querySelector('dialog[open]')) go(null) }
  return [el('div', { className: home.top }, title), el('div', { className: 'h3-page' }, stage, side)]
}

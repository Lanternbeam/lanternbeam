// The Map tab: each floor's plan with its rooms and devices, zooming in to a room, and the setup for administrators. app.js gives it what it needs from the page.
import * as map from '/map.js'
import { isDown, litLights, nameOf } from '/model.js'
import { ago, buildMotion, motionNow } from '/dashboard.js'
import { doorsInto, PACE, sensorsOf, stepsIn, walksFor } from '/steps.js'
import { buildTemps, readTemp } from '/temperature.js'
import { byFloor } from '/lights.js'

const SVG = 'http://www.w3.org/2000/svg'
// Drawn on a 24 by 24 grid.
const ICONS = {
  light: 'M9 18h6M10 21h4M8.5 15c-1.500-1.200-2.500-3-2.500-5a6 6 0 0 1 12 0c0 2-1 3.800-2.500 5z', switch: 'M12 3v9M6.500 7a8 8 0 1 0 11 0', fan: 'M12 12c-1-4 0-8 3-8s3 4-3 8c4-1 8 0 8 3s-4 3-8-3c1 4 0 8-3 8s-3-4 3-8c-4 1-8 0-8-3s4-3 8 3',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', cover: 'M4 20V6l8-3 8 3v14M7 20v-9h10v9M7 14h10M7 17h10', door: 'M7 21V3h10v18M4 21h16M14 12v1', window: 'M5 4h14v16H5zM12 4v16M5 12h14',
  motion: 'M13 5.500a1.500 1.500 0 1 0 0-.1M9 21l2.500-6 3 2v4M7 12l2.500-3.500h4l2 3 2.500 1M11.500 15l1.500-6', camera: 'M3 7h12v10H3zM15 11l6-3v8l-6-3', media: 'M7 3h10v18H7zM12 7v.1M12 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6', climate: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 9v8',
  printer: 'M4 4h16v16H4zM4 8h16M12 8v4M10.500 12h3l-1.500 2zM8 17h8', fridge: 'M7 3h10v18H7zM7 10h10M10 6v1.500M10 13v3', vacuum: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', alarm: 'M12 4l9 16H3zM12 10v4M12 17v.1',
}
export function icon(kind) {
  const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', ICONS[kind]); svg.append(path); return svg
}

// A left footprint, pointing up. The right one is its mirror image.
const FOOT = 'M4.700.400C6.300.100 6.900 1.800 6.700 3.300C6.600 4.400 6.200 5.400 5.900 5.900L4 5.800C3.500 4.600 3.100 3.400 3.300 2.200C3.500 1.100 4 .500 4.700.400zM4.100 6.700L5.900 6.800C6.100 8 5.800 9.100 5 9.100C4.100 9.100 3.900 7.900 4.100 6.700z'
export function footprints(parts, ratio, seed) {
  const walk = document.createElement('div'), { long, steps } = stepsIn(parts, ratio, seed)
  walk.className = 'walk'; walk.setAttribute('aria-hidden', 'true')
  steps.forEach(({ at: [x, y], turn, left }, i) => {
    const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path')
    svg.setAttribute('viewBox', '0 0 10 10'); path.setAttribute('d', FOOT); svg.append(path)
    Object.assign(svg.style, { left: `${x * 100}%`, top: `${y * 100}%`, height: `${long * 100}%`, transform: `translate(-50%,-50%) rotate(${turn}deg) scaleX(${left ? 1 : -1})`, animationDuration: `${steps.length * PACE}ms`, animationDelay: `${i * PACE}ms` })
    walk.append(svg)
  })
  return walk
}

// Pictures of floors that were already fetched, so a redraw or another floor doesn't ask again.
const pictures = new Map()
const bytes = data => Uint8Array.from(atob(data), c => c.charCodeAt(0))
export function pictureOf(id, post) {
  if (!pictures.has(id)) pictures.set(id, post('read', { id }).then(({ plan }) => { if (!plan) throw new Error('No plan'); return { ...plan, url: URL.createObjectURL(new Blob([bytes(plan.data)], { type: plan.type })) } }).catch(e => { pictures.delete(id); throw e }))
  return pictures.get(id)
}

// Makes a picture small enough to keep, and finds out whether it is a drawing on white, which is shown light on dark like the rest of the page.
async function readPicture(file) {
  const image = new Image(), url = URL.createObjectURL(file)
  try {
    image.src = url; await image.decode()
    const { naturalWidth: w, naturalHeight: h } = image
    for (const most of [2400, 1800, 1300, 900]) {
      const size = Math.min(1, most / Math.max(w, h)), sheet = document.createElement('canvas'), pen = sheet.getContext('2d')
      sheet.width = Math.max(1, Math.round(w * size)); sheet.height = Math.max(1, Math.round(h * size))
      pen.fillStyle = '#fff'; pen.fillRect(0, 0, sheet.width, sheet.height); pen.drawImage(image, 0, 0, sheet.width, sheet.height)
      const small = document.createElement('canvas'), look = small.getContext('2d'); small.width = small.height = 48; look.drawImage(sheet, 0, 0, 48, 48)
      const dots = look.getImageData(0, 0, 48, 48).data; let white = 0
      for (let i = 0; i < dots.length; i += 4) if (Math.min(dots[i], dots[i + 1], dots[i + 2]) > 200) white++
      for (const type of ['image/webp', 'image/jpeg']) {
        const [, kind, data] = sheet.toDataURL(type, .88).match(/^data:([^;]+);base64,(.*)$/) || []
        if (kind === type && data.length < 1300000) return { type, data, ratio: w / h, pale: white / 2304 > .6 }
      }
    }
  } catch { /* said below */ } finally { URL.revokeObjectURL(url) }
  return null
}

// What is open now. It outlasts a redraw of the page.
const now = { floor: null, area: null, setup: false }
export const openAt = area => { now.area = area; now.setup = false }
export const placeNow = () => now.area
let saving = false, wanted = null

export function mapPage(home) {
  const { el, text, onPaint } = home, admin = home.admin(), title = el('h1', { textContent: 'Map' })
  if (home.map() === undefined) return [title, el('p', { className: 'lead', textContent: 'The map could not be loaded. Refresh the page to try again.' })]
  if (!admin) now.setup = false
  const rooms = new Map(home.rooms().map(r => [r.id, r])), areas = new Map(home.reg().areas.map(a => [a.area_id, a.name]))
  const roomOf = id => rooms.get(id) || { id, name: areas.get(id) || 'A room that is no longer there', controls: [], scenes: [], readings: [], more: [], cameras: [] }
  const temps = new Map(buildTemps(home.states(), home.reg()).rooms.map(r => [r.id, r.items.find(t => !t.damp && !home.kit().fridge?.temps.includes(t.id))?.id])), sensors = buildMotion(home.states(), home.reg())
  const plan = () => home.map() || map.EMPTY
  if (now.area && !plan().floors.some(f => f.id === now.floor && f.rooms.some(r => r.area === now.area))) { const f = plan().floors.find(x => x.rooms.some(r => r.area === now.area)); if (f) now.floor = f.id; else if (!now.setup) now.area = null }
  const floorNow = () => plan().floors.find(f => f.id === now.floor) || plan().floors[0] || null

  // One change after another is saved in order, the newest last.
  async function save(next) {
    home.keep(next); wanted = next
    if (saving) return
    saving = true
    try { while (wanted) { const sent = wanted; wanted = null; await home.post('save', { map: sent }) } } catch { wanted = null; await home.reload(); home.build(); home.notice('That change to the map was not saved. Try again.') }
    saving = false
  }

  const picks = el('div', { className: 'seg map-floors', role: 'group', 'aria-label': 'Floors' }), tools = el('div', { className: 'map-tools' }), stage = el('div', { className: 'stage' }), side = el('div', { className: 'map-side' })
  const world = el('div', { className: 'world' }), sheet = el('img', { alt: '', draggable: false }), shapes = el('div', { className: 'shapes' }), walks = el('div', { className: 'walks' }), marks = el('div', { className: 'marks' }), hint = el('p', { className: 'stage-hint', hidden: true })
  world.append(sheet, shapes, walks, marks); stage.append(world, hint)
  const whole = el('button', { className: 'whole', textContent: 'Whole floor', onclick: () => go(null) }); stage.append(whole)
  // Painters of the stage and of the panel beside it. Each is replaced when what it shows is.
  let onStage = [], keepFrom = 0, drawing = null, quiet = null
  onPaint(() => onStage.forEach(f => f()))

  // For how much longer motion shows, for a room or for one device. Nothing may be reported at the moment it is over, so look again then.
  function motionLeft(list, doors) {
    const left = home.online() && !now.setup ? Math.max(walksFor(list, home.moved(), home.states(), home.walk()), walksFor(doors, home.swung(), home.states(), home.walk())) : 0
    if (left > 0 && left < Infinity) { clearTimeout(quiet); quiet = setTimeout(() => { if (stage.isConnected) onStage.forEach(f => f()) }, Math.min(left, 1000)) }
    return left
  }

  let shownPlan = null
  function fit(still) {
    const floor = floorNow(), wide = stage.clientWidth, high = stage.clientHeight
    if (!floor || !wide) return
    const parts = now.area && !drawing && floor.rooms.find(r => r.area === now.area)?.parts, v = map.viewOf(wide, high, floor.ratio, parts ? map.boxOf(parts) : null, now.setup ? .6 : .84)
    stage.style.setProperty('--ratio', floor.ratio)
    world.classList.toggle('still', !!still); stage.classList.toggle('near', !!parts)
    for (const k of ['width', 'height', 'left', 'top']) world.style[k] = `${v[k]}px`
    if (still) { void world.offsetWidth; world.classList.remove('still') }
  }
  new ResizeObserver((_, seen) => { if (stage.isConnected) fit(true); else seen.disconnect() }).observe(stage)
  const put = (node, [x, y, w, h]) => { node.style.left = `${x * 100}%`; node.style.top = `${y * 100}%`; if (w !== undefined) { node.style.width = `${w * 100}%`; node.style.height = `${h * 100}%` } }
  const at = e => { const b = world.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
  // Follows a finger or the mouse from a press until it lets go. `moved` says whether it was more than a press.
  function follow(node, start) {
    node.addEventListener('pointerdown', e => {
      if (e.button) return
      const act = start(e, at(e))
      if (!act) return
      e.preventDefault(); e.stopPropagation(); node.setPointerCapture(e.pointerId)
      const [x, y] = [e.clientX, e.clientY]; let moved = false
      const move = n => { moved ||= Math.hypot(n.clientX - x, n.clientY - y) > 4; if (moved) act.move(at(n)) }
      const end = n => { node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', end); node.removeEventListener('pointercancel', end); act.end(moved, n.type === 'pointercancel') }
      node.addEventListener('pointermove', move); node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end)
    })
  }

  function go(area, focus = true) {
    if (area === now.area && !drawing) return
    now.area = area; drawing = null
    if (area && !now.setup) home.note(roomOf(area).name)
    home.address(area); drawStage(); fit(); drawSide(); home.paint()
    if (focus) (area ? side.querySelector('h2') : side.querySelector('button'))?.focus({ preventScroll: true })
    if (area && side.getBoundingClientRect().top > innerHeight * .8 && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'nearest' })
  }

  const thingsOf = area => map.thingsIn(roomOf(area), home.states(), home.reg(), home.kit())
  function marker(thing, area, floor) {
    const says = el('span', { className: 'says' }), node = el('button', { className: `mark-on is-${thing.kind}`, type: 'button' }, icon(thing.kind), says)
    put(node, thing.at)
    if (now.setup) {
      node.setAttribute('aria-label', `Move ${thing.name}`); text(says, thing.name)
      follow(node, () => { if (now.area !== area) return null; let place = thing.at; node.classList.add('held'); return { move: to => { place = to.map(v => map.clamp(v)); put(node, place) }, end: (moved, gone) => { node.classList.remove('held'); if (moved && !gone) { thing.at = place; save(map.withSpot(plan(), floor.id, thing.id, place)) } else put(node, thing.at) } } })
      // The arrow keys move it too.
      node.addEventListener('keydown', e => { const by = { ArrowLeft: [-.004, 0], ArrowRight: [.004, 0], ArrowUp: [0, -.004], ArrowDown: [0, .004] }[e.key]; if (by && now.area === area) { e.preventDefault(); thing.at = thing.at.map((v, i) => map.clamp(v + by[i])); put(node, thing.at); save(map.withSpot(plan(), floor.id, thing.id, thing.at)) } })
      if (now.area !== area) node.addEventListener('click', () => go(area))
      return node
    }
    node.addEventListener('click', () => {
      const press = !home.viewOnly() && map.pressOf(thing, home.states())
      if (press) home.send(thing.id, press.control, press.service)
      else if (now.area !== area) go(area)
      else if (thing.kind === 'printer') home.open('printers')
      else side.querySelector(thing.kind === 'camera' ? '.camera' : 'h2')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    let seen = ''
    const eyes = sensorsOf(thing, sensors, home.reg()), door = thing.kind === 'door' ? [thing] : []
    onStage.push(() => {
      const v = map.thingNow(thing, home.states()), sees = eyes.length + door.length > 0 && motionLeft(eyes, door) > 0, key = JSON.stringify([v, sees])
      if (key === seen) return
      seen = key
      for (const k of ['on', 'alert', 'down', 'waiting']) node.classList.toggle(k, !!v[k])
      node.classList.toggle('sees', sees)
      const short = thing.name.startsWith(roomOf(area).name + ' ') ? thing.name.slice(roomOf(area).name.length + 1) : thing.name
      text(says, short); node.title = [thing.name, v.says, sees && !door.length && 'sees motion'].filter(Boolean).join(': '); node.setAttribute('aria-label', node.title)
    })
    return node
  }

  function drawStage() {
    const floor = floorNow(); onStage = []
    shapes.replaceChildren(); walks.replaceChildren(); marks.replaceChildren(); whole.hidden = !now.area; stage.classList.toggle('setup', now.setup); stage.classList.toggle('drawing', !!drawing); stage.classList.toggle('paper', !!floor && !floor.pale); hint.hidden = !drawing
    if (!floor) return
    if (shownPlan !== floor.plan) {
      shownPlan = floor.plan; sheet.removeAttribute('src'); stage.classList.remove('lost')
      pictureOf(floor.plan, home.planPost).then(p => { if (shownPlan === floor.plan) sheet.src = p.url }, () => { if (shownPlan === floor.plan) { shownPlan = null; stage.classList.add('lost') } })
    }
    sheet.classList.toggle('pale', floor.pale); sheet.alt = `Floor plan, ${floor.name}`
    const allDoors = map.doorsOn(plan(), home.rooms(), home.states(), home.reg(), home.kit())
    for (const placedRoom of floor.rooms) {
      const { area } = placedRoom
      // Moving or resizing one of its rectangles replaces these.
      let { parts } = placedRoom
      const room = roomOf(area), here = now.area === area, blocks = parts.map((p, i) => {
        const block = el('div', { className: 'block' }); put(block, p); shapes.append(block)
        if (!now.setup) block.addEventListener('click', () => go(area, false))
        else if (!here) block.addEventListener('click', () => { if (!drawing) go(area, false) })
        else {
          const change = next => { p = next; put(block, p); dots.forEach((d, n) => put(d, [p[0] + (n % 2) * p[2], p[1] + (n > 1) * p[3]])); put(tag, map.middleOf(parts.map((q, n) => n === i ? p : q))) }
          const done = (moved, gone) => { if (moved && !gone) save(map.withParts(plan(), floor.id, area, parts = parts.map((q, n) => n === i ? p : q))); else if (gone) change(parts[i]) }
          const dots = [0, 1, 2, 3].map(n => { const d = el('div', { className: 'corner' }); follow(d, () => ({ move: to => change(map.resized(p, n, to)), end: done })); return d })
          follow(block, (_, from) => { const was = p; return { move: to => change(map.shifted(was, to[0] - from[0], to[1] - from[1])), end: done } })
          marks.append(...dots); queueMicrotask(() => change(p))
        }
        return block
      })
      const named = now.setup || map.hasNames(floor), name = named ? el('span', { textContent: room.name }) : '', warm = el('b'), tag = el('button', { className: `tag${here ? ' here' : ''}`, type: 'button', 'aria-label': `Zoom in to ${room.name}`, onclick: () => go(area) }, name, warm)
      put(tag, map.middleOf(parts)); marks.append(tag)
      const things = map.placed(thingsOf(area).filter(t => map.isShown(t, plan())), parts, floor)
      for (const t of things) { const node = marker(t, area, floor); node.classList.toggle('here', here); marks.append(node) }
      for (const b of blocks) b.classList.toggle('here', here)
      const own = sensors.filter(s => s.room === area), doors = doorsInto(area, allDoors, home.doorRooms()); let walk = null
      onStage.push(() => {
        const r = temps.get(area) && home.states()[temps.get(area)] && readTemp(home.states()[temps.get(area)], home.reg().unit); text(warm, r ? `${Math.round(r.value)}°` : ''); tag.classList.toggle('blank', !named && !r)
        if (now.setup) return
        const lit = litLights(room, home.states()).length > 0, left = motionLeft(own, doors)
        for (const b of blocks) b.classList.toggle('lit', lit)
        if (left > 0 && !walk) walks.append(walk = footprints(parts, floor.ratio, area.length))
        else if (left <= 0 && walk) { const old = walk; walk = null; old.classList.add('gone'); setTimeout(() => old.remove(), 800) }
      })
    }
  }
  // Draws a new rectangle on the plan.
  follow(stage, (e, from) => {
    if (!drawing) return null
    const box = el('div', { className: 'block here' }); let part = null; shapes.append(box)
    return { move: to => { part = map.drawnPart(from, to); box.hidden = !part; if (part) put(box, part) }, end: (_, gone) => {
      box.remove()
      if (!part || gone) return
      const area = drawing; drawing = null; now.area = area; save(map.withPart(plan(), floorNow().id, area, part)); again()
    } }
  })

  const again = () => { drawPicks(); drawStage(); fit(); drawSide(); home.paint() }
  const inFloor = f => { now.floor = f.id; now.area = drawing = null; home.address(null); drawPicks(); drawStage(); fit(true); drawSide(); home.paint() }

  function drawPicks() {
    const floor = floorNow(), all = plan().floors
    picks.replaceChildren(...all.map(f => el('button', { textContent: f.name, 'aria-pressed': String(f === floor), onclick: () => inFloor(f) }))); picks.hidden = !all.length || all.length === 1 && !now.setup
    tools.replaceChildren(...admin && all.length ? [el('button', { className: now.setup ? 'go' : '', textContent: now.setup ? 'Done' : 'Set up the map', onclick: () => { now.setup = !now.setup; drawing = null; again() } })] : [])
    page.classList.toggle('empty', !all.length)
  }

  // Beside the map: the open room, or every room on this floor.
  function drawSide() {
    home.forget(keepFrom)
    const floor = floorNow()
    side.replaceChildren(...!floor ? [begin()] : now.setup ? setupSide(floor) : now.area ? roomSide() : [floorSide(floor)])
    home.leftCameras()
  }
  function roomSide() {
    const view = home.roomView(roomOf(now.area)); view.querySelector('h2').tabIndex = -1
    return [view]
  }
  function floorSide(floor) {
    const list = floor.rooms.map(r => roomOf(r.area)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    if (!list.length) return el('section', { className: 'panel' }, el('h2', { textContent: 'No rooms here yet' }), el('p', { className: 'sum', textContent: admin ? 'Press “Set up the map” to show where the rooms are.' : 'An administrator can add the rooms.' }))
    return el('section', { className: 'panel floor-rooms' }, el('h2', { textContent: floor.name }), el('ul', {}, ...list.map(r => {
      const note = el('span', { className: 'note' }), warm = el('span', { className: 'draw' })
      onPaint(() => {
        const s = home.states(), lit = litLights(r, s).length, m = motionNow(sensors.filter(x => x.room === r.id), home.moved(), s).recent[0], t = temps.get(r.id) && s[temps.get(r.id)] && readTemp(s[temps.get(r.id)], home.reg().unit)
        const open = r.readings.filter(id => ['door', 'window', 'garage_door', 'opening'].includes(s[id]?.attributes.device_class) && s[id].state === 'on').length, loose = r.controls.filter(id => id.startsWith('lock.') && !isDown(s[id]) && s[id].state !== 'locked').length
        text(note, [lit && `${lit} light${lit > 1 ? 's' : ''} on`, open && `${open} open`, loose && 'unlocked', m && (m.on ? 'motion now' : `motion ${ago(m.at)}`)].filter(Boolean).join(', ') || 'Quiet'); text(warm, t ? `${Math.round(t.value)}°` : '')
      })
      return el('li', {}, el('button', { onclick: () => go(r.id) }, el('span', { className: 'who' }, el('span', { className: 'name', textContent: r.name }), note), warm))
    })))
  }

  // The setup.
  const choose = (label, done, props = {}) => {
    const file = el('input', { type: 'file', hidden: true, onchange: () => { const [f] = file.files; file.value = ''; if (f) done(f) }, ...props }), press = el('button', { type: 'button', textContent: label, onclick: () => file.click() })
    return el('span', {}, press, file)
  }
  async function addPicture(file, then) {
    home.notice('Adding the picture…')
    const read = await readPicture(file)
    if (!read) return home.notice('That file could not be read as a picture. Use a PNG or JPEG, such as a screenshot of the plan.')
    try {
      const answer = await home.planPost('save', { type: read.type, data: read.data })
      if (!answer.id) return home.notice(answer.full ? 'There are too many pictures waiting to be removed. Try again in an hour.' : 'The picture was not saved. Try again.')
      await then({ plan: answer.id, ratio: read.ratio, pale: read.pale }); home.quiet()
    } catch { home.notice('The picture was not saved. Try again.') }
  }
  const adder = () => {
    const names = byFloor([...rooms.values()], home.reg()).filter(f => f.id).map(f => f.name), next = names.find(n => !plan().floors.some(f => f.name === n)) || `Floor ${plan().floors.length + 1}`
    const name = el('input', { type: 'text', id: 'floor-name', maxLength: 40, value: next, autocomplete: 'off' })
    return el('div', { className: 'option' }, el('label', { htmlFor: 'floor-name', textContent: 'Name of the floor' }), name, choose('Choose its picture', f => addPicture(f, more => { const id = map.newFloorId(plan()); now.floor = id; now.area = null; now.setup = true; save({ ...plan(), floors: [...plan().floors, { id, name: name.value.trim() || next, ...more, rooms: [], spots: {} }] }); again() }), { accept: 'image/*' }))
  }
  const load = () => choose('Load a saved map', async file => {
    const copy = file.size < 12e6 && map.unpacked(await file.text())
    if (!copy) return home.notice('That file is not a saved map.')
    if (plan().floors.length && !await home.ask('Replace the map that is here now with the one in the file?', 'Replace it')) return
    home.notice('Loading the map…')
    try {
      const floors = []
      for (const f of copy.map.floors) { const { type, data } = copy.plans[f.plan], { id } = await home.planPost('save', { type, data }); if (!id) throw new Error('Not kept'); floors.push({ ...f, plan: id }) }
      const next = { floors, show: copy.map.show }; await home.post('save', { map: next }); home.keep(next); now.floor = floors[0].id; now.area = null; again(); home.notice('The map is loaded.')
    } catch { home.notice('The map in that file was not accepted, so nothing was changed.') }
  }, { accept: '.json,application/json' })
  async function copyOut() {
    try {
      const plans = {}
      for (const f of plan().floors) { const { type, data } = await pictureOf(f.plan, home.planPost); plans[f.plan] = { type, data } }
      const url = URL.createObjectURL(new Blob([map.packed(plan(), plans)], { type: 'application/json' })); el('a', { href: url, download: 'home-map.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch { home.notice('The copy could not be made. Try again.') }
  }
  const begin = () => el('section', { className: 'panel' }, el('h2', { textContent: 'Put your home on a map' }), ...admin ? [el('p', { className: 'sum', textContent: 'Add a picture of each floor, such as the builder’s floor plan or a photo of your own drawing. Then show where the rooms are, and your devices appear in them.' }), adder(), el('p', { className: 'when', textContent: 'The pictures are kept with this page’s settings. Only people who sign in here can see them.' }), el('div', { className: 'map-tools' }, load())] : [el('p', { className: 'sum', textContent: 'An administrator can add the floor plans here.' })])

  function setupSide(floor) {
    if (drawing) return [el('section', { className: 'panel' }, el('h2', { textContent: `Draw ${roomOf(drawing).name}` }), el('p', { className: 'sum', textContent: 'On the plan, drag from one corner of the room to the opposite corner.' }), el('button', { textContent: 'Cancel', onclick: () => { drawing = null; again() } }))]
    if (now.area) return [roomSetup(floor)]
    const free = [...areas].filter(([id]) => !floor.rooms.some(r => r.area === id)).sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }))
    const pick = el('select', { id: 'map-room' }, ...free.map(([value, name]) => el('option', { value, textContent: name })))
    const name = el('input', { type: 'text', id: 'map-name', maxLength: 40, value: floor.name, autocomplete: 'off', onchange: () => { if (name.value.trim()) { save(map.withFloor(plan(), floor.id, { name: name.value.trim() })); drawPicks() } } })
    return [
      el('section', { className: 'panel' }, el('h2', { textContent: 'Rooms on this floor' }), el('p', { className: 'sum', textContent: 'Choose a room, then draw it on the plan. Press a drawn room to move it, change its size or place its devices.' }),
        free.length ? el('div', { className: 'option' }, el('label', { htmlFor: 'map-room', textContent: 'Room to add' }), pick, el('button', { className: 'go', textContent: 'Draw it', onclick: () => draw(pick.value) })) : el('p', { textContent: 'Every room is on this floor.' }),
        el('ul', {}, ...floor.rooms.map(r => el('li', { className: 'row' }, el('span', { className: 'name', textContent: roomOf(r.area).name }), el('button', { textContent: 'Change', 'aria-label': `Change ${roomOf(r.area).name}`, onclick: () => go(r.area) }))))),
      el('section', { className: 'panel' }, el('h2', { textContent: 'This floor' }), el('div', { className: 'option' }, el('label', { htmlFor: 'map-name', textContent: 'Name' }), name),
        el('div', { className: 'map-tools' }, choose('Replace the picture', f => addPicture(f, more => { save(map.withFloor(plan(), floor.id, more)); again() }), { accept: 'image/*' }), el('button', { textContent: floor.pale ? 'Show the picture as it is' : 'Show light on dark', onclick: () => { save(map.withFloor(plan(), floor.id, { pale: !floor.pale })); again() } }),
          el('button', { textContent: map.hasNames(floor) ? 'Hide the room names' : 'Show the room names', title: 'For a picture that has the names on it already', onclick: () => { save(map.withFloor(plan(), floor.id, { names: !map.hasNames(floor) })); again() } }),
          el('button', { className: 'danger', textContent: 'Remove this floor', onclick: async () => { if (await home.ask(`Remove ${floor.name} from the map, with its picture and the places of its rooms and devices?`, 'Remove it')) { save(map.withoutFloor(plan(), floor.id)); now.floor = null; if (!plan().floors.length) now.setup = false; again() } } }))),
      plan().floors.length < map.MOST_FLOORS ? el('section', { className: 'panel' }, el('h2', { textContent: 'Add a floor' }), adder()) : null,
      el('section', { className: 'panel' }, el('h2', { textContent: 'Keep a copy' }), el('p', { className: 'sum', textContent: 'A file with the whole map and its pictures, for a backup or to load on another page.' }), el('div', { className: 'map-tools' }, el('button', { textContent: 'Save a copy', onclick: copyOut }), load())),
    ].filter(Boolean)
  }
  const draw = area => { drawing = area; text(hint, `Drag across ${roomOf(area).name}`); again(); if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start' }) }
  function roomSetup(floor) {
    const area = now.area, room = roomOf(area), here = floor.rooms.find(r => r.area === area), things = thingsOf(area)
    if (!here) { now.area = null; return setupSide(floor)[0] }
    const flips = things.map(t => { const on = map.isShown(t, plan()), id = `show-${t.id}`; return el('li', { className: 'row' }, el('div', { className: 'who' }, el('span', { className: 'name', textContent: t.name })), el('button', { id, className: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': `Show ${t.name} on the map`, onclick: () => { save(map.withShown(plan(), t, !on)); again(); document.getElementById(id)?.focus({ preventScroll: true }) } }, el('span'))) })
    return el('section', { className: 'panel' }, el('h2', { tabIndex: -1, textContent: room.name }), el('p', { className: 'sum', textContent: 'Drag the room or its corners on the plan. Drag a device to where it is.' }),
      el('div', { className: 'map-tools' }, here.parts.length < 8 ? el('button', { textContent: 'Add another part', title: 'For a room that is not a rectangle', onclick: () => draw(area) }) : null, here.parts.length > 1 ? el('button', { textContent: 'Remove the last part', onclick: () => { save(map.withParts(plan(), floor.id, area, here.parts.slice(0, -1))); again() } }) : null,
        el('button', { className: 'danger', textContent: 'Take off the map', onclick: () => { save(map.withParts(plan(), floor.id, area, [])); now.area = null; again() } })),
      el('h3', { textContent: 'Devices on the map' }), flips.length ? el('ul', {}, ...flips) : el('p', { className: 'sum', textContent: 'Home Assistant has no devices in this room.' }))
  }

  const page = el('div', { className: 'map' }, stage, side)
  document.onkeydown = e => { if (e.key === 'Escape' && page.isConnected && (now.area || drawing) && !document.querySelector('dialog[open]')) { if (drawing) { drawing = null; again() } else go(null) } }
  keepFrom = home.marked()
  drawPicks(); drawStage(); drawSide(); requestAnimationFrame(() => fit(true))
  return [el('div', { className: 'rooms-top' }, title, picks, tools), page]
}

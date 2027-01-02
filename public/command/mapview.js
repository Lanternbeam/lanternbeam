// The Map page: the home drawn as a space station, or in Lanternbeam and Wizard as the floor's own picture, floor by floor, with its rooms and devices, zooming in to a room.
// The floors, rooms and places of devices are set up on /setup/, in its Map tab. This page only reads them. station.js works out the drawing.
import * as map from '/map.js'
import { isDown, litLights } from '/model.js'
import { ago, buildMotion, motionNow } from '/dashboard.js'
import { doorsInto, sensorsOf, walksFor } from '/steps.js'
import { buildTemps, readTemp } from '/temperature.js'
import { solarNow } from '/solar.js'
import { footprints, icon, pictureOf } from '/mapview.js'
import { planPost } from '/auth.js'
import { live } from '/command/live.js'
import { el, say as text, svg } from '/command/ui.js'
import { picks as choices, soft } from '/command/controls.js'
import { leftCameras } from '/command/cams.js'
import { stationOf } from '/command/station.js'
import { linesOf } from '/command/plan.js'
import { skin } from '/command/skin.js'

// What is open now. It outlasts a redraw of the page.
const now = { floor: null, area: null }
export const openAt = area => { now.area = area || null }

const box = ([x, y, width, height], more = {}) => svg('rect', { x, y, width, height, ...more })
// The picture of a floor as lines in the color of the look, and which part of it is drawn. Done here dot by dot: Safari ignores a filter on a picture inside a drawing.
const lit = new Map()
function linesIn(plan, color) {
  const key = `${plan} ${color}`
  if (!lit.has(key)) lit.set(key, pictureOf(plan, (act, body) => planPost(live.auth, act, body)).then(async p => {
    const img = new Image(); img.src = p.url; await img.decode()
    const sheet = el('canvas', { width: img.naturalWidth, height: img.naturalHeight }), pen = sheet.getContext('2d', { willReadFrequently: true })
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, sheet.width, sheet.height); pen.drawImage(img, 0, 0)
    const { dots, box: drawn } = linesOf(pen.getImageData(0, 0, sheet.width, sheet.height).data, sheet.width, sheet.height)
    pen.putImageData(new ImageData(dots, sheet.width), 0, 0); pen.globalCompositeOperation = 'source-in'; pen.fillStyle = color; pen.fillRect(0, 0, sheet.width, sheet.height)
    return { url: URL.createObjectURL(await new Promise((ok, no) => sheet.toBlob(b => b ? ok(b) : no(new Error('No picture'))))), drawn: drawn || [0, 0, 1, 1] }
  }).catch(e => { lit.delete(key); throw e }))
  return lit.get(key)
}

// The drawing of one floor: the whole picture as lines of light in the hull, with the rooms on it. Without `lines`, only the rooms' outlines.
function stationDrawing(floor, lines) {
  const s = stationOf(floor, !!live.kit.solar, lines?.drawn), [cx, cy] = s.middle, layer = (name, ...kids) => svg('g', { class: name }, ...kids), all = name => layer(name, ...s.rooms.map(r => box(r))), around = name => layer(name, ...s.hull.map(r => box(r)))
  return svg('svg', { viewBox: `0 0 ${s.wide} ${s.high}`, class: `station${lines ? ' drawn' : ''}` }, layer('st-stars', ...s.stars.map(([x, y, r]) => svg('circle', { cx: x, cy: y, r }))), layer('st-orbit', ...s.orbits.map(r => svg('circle', { cx, cy, r }))),
    layer('st-truss', ...s.truss.map(([from, y, to]) => svg('path', { d: `M${from} ${y - 7}H${to}M${from} ${y + 7}H${to}` }))), layer('st-wings', ...s.wings.map(w => box(w)), svg('path', { d: s.wings.map(([x, y, w, h]) => `M${x + w / 2} ${y}v${h}` + [1, 2, 3, 4, 5].map(i => `M${x} ${y + h * i / 6}h${w}`).join('')).join('') || 'M0 0' })),
    around('st-hull-edge'), around('st-hull'), around('st-ribs'), around('st-field'), all('st-deck'),
    ...lines ? [svg('image', { width: s.wide, height: s.high, preserveAspectRatio: 'none', class: 'st-plan', href: lines.url })] : [], all('st-glow wide'), all('st-glow'), all('st-walls'))
}

// `home` has rooms(), roomView(room), forget(mark), marked(), address(area) and open(page).
export function mapPage(home) {
  const onPaint = f => live.onPaint(f), title = el('h1', { textContent: skin.map || live.settings.name || 'Map' })
  if (!live.map?.floors.length) {
    const failed = live.map === undefined
    return [el('div', { className: 'sheet' }, title, soft(!failed ? 'There is no map yet. An administrator sets it up.' : live.mapFailed ? 'The map could not be loaded. Refresh the page to try again.' : 'Loading the map'), !failed && live.me?.is_admin ? el('div', {}, el('button', { type: 'button', className: 'btn go', textContent: 'Set up the map', onclick: () => location.assign('/setup/#map') })) : null)]
  }
  const rooms = new Map(home.rooms().map(r => [r.id, r])), areas = new Map(live.reg.areas.map(a => [a.area_id, a.name]))
  const roomOf = id => rooms.get(id) || { id, name: areas.get(id) || 'A room that is no longer there', controls: [], scenes: [], readings: [], more: [], cameras: [] }
  const temps = new Map(buildTemps(live.states, live.reg).rooms.map(r => [r.id, r.items.find(t => !t.damp && !live.kit.fridge?.temps.includes(t.id))?.id])), sensors = buildMotion(live.states, live.reg)
  const plan = () => live.map
  if (now.area && !plan().floors.some(f => f.id === now.floor && f.rooms.some(r => r.area === now.area))) { const f = plan().floors.find(x => x.rooms.some(r => r.area === now.area)); if (f) now.floor = f.id; else now.area = null }
  const floorNow = () => plan().floors.find(f => f.id === now.floor) || plan().floors[0] || null

  const picks = el('div'), stage = el('div', { className: 'station-view' }), side = el('div', { className: 'map-side' })
  const world = el('div', { className: 'world' }), sheet = el('div', { className: 'plan', role: 'img' }), shapes = el('div', { className: 'shapes' }), walks = el('div', { className: 'walks' }), marks = el('div', { className: 'marks' })
  world.append(sheet, shapes, walks, marks); stage.append(world)
  const whole = el('button', { type: 'button', className: 'btn whole', textContent: 'Whole floor', onclick: () => go(null) }); stage.append(whole)
  // Painters of the stage and of the panel beside it. Each is replaced when what it shows is.
  let onStage = [], keepFrom = 0, quiet = null
  onPaint(() => { onStage.forEach(f => f()); stage.classList.toggle('making', live.kit.solar ? solarNow(live.kit.solar, live.states).made > .02 : false) })

  // For how much longer motion shows, for a room or for one device. Nothing may be reported at the moment it is over, so look again then.
  function motionLeft(list, doors) {
    const left = live.online ? Math.max(walksFor(list, live.moved, live.states, live.settings.walk), walksFor(doors, live.swung, live.states, live.settings.walk)) : 0
    if (left > 0 && left < Infinity) { clearTimeout(quiet); quiet = setTimeout(() => { if (stage.isConnected) onStage.forEach(f => f()) }, Math.min(left, 1000)) }
    return left
  }

  let shownPlan = null
  // Lanternbeam and Wizard show the picture of the floor itself.
  function planPicture(floor) {
    const img = el('img', { alt: '', draggable: false }); stage.classList.remove('lost', 'shown'); sheet.classList.toggle('pale', !!floor.pale)
    pictureOf(floor.plan, (act, body) => planPost(live.auth, act, body)).then(p => { if (shownPlan === floor.id) { img.src = p.url; stage.classList.add('shown') } }, () => { if (shownPlan === floor.id) { shownPlan = null; stage.classList.add('lost') } })
    return img
  }
  // The station waits for its picture, so it doesn't grow while you look at it. If the picture can't be had, the rooms still make one.
  function planStation(floor) {
    const put = lines => { if (shownPlan === floor.id) { sheet.replaceChildren(stationDrawing(floor, lines)); stage.classList.toggle('lost', !lines) } }
    stage.classList.remove('lost'); sheet.replaceChildren(); linesIn(floor.plan, getComputedStyle(document.documentElement).getPropertyValue('--plan').trim()).then(put, () => put(null))
  }
  function fit(still) {
    const floor = floorNow(), wide = stage.clientWidth, high = stage.clientHeight
    if (!floor || !wide) return
    const parts = now.area && floor.rooms.find(r => r.area === now.area)?.parts, v = map.viewOf(wide, high, floor.ratio, parts ? map.boxOf(parts) : null)
    // A whole floor leaves room for the hull around it.
    if (!parts) { v.left += v.width * .08; v.top += v.height * .08; v.width *= .84; v.height *= .84 }
    stage.style.setProperty('--ratio', floor.ratio)
    world.classList.toggle('still', !!still); stage.classList.toggle('near', !!parts)
    for (const k of ['width', 'height', 'left', 'top']) world.style[k] = `${v[k]}px`
    if (still) { void world.offsetWidth; world.classList.remove('still') }
  }
  new ResizeObserver((_, seen) => { if (stage.isConnected) fit(true); else seen.disconnect() }).observe(stage)
  const put = (node, [x, y, w, h]) => { node.style.left = `${x * 100}%`; node.style.top = `${y * 100}%`; if (w !== undefined) { node.style.width = `${w * 100}%`; node.style.height = `${h * 100}%` } }
  function go(area, focus = true) {
    if (area === now.area) return
    now.area = area
    home.address(area); drawStage(); fit(); drawSide(); live.paint()
    if (focus) (area ? side.querySelector('h2') : side.querySelector('button'))?.focus({ preventScroll: true })
    if (area && side.getBoundingClientRect().top > innerHeight * .8 && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'nearest' })
  }

  const thingsOf = area => map.thingsIn(roomOf(area), live.states, live.reg, live.kit)
  function marker(thing, area, floor) {
    const says = el('span', { className: 'says' }), node = el('button', { className: `mark-on is-${thing.kind}`, type: 'button' }, icon(thing.kind), says)
    put(node, thing.at)
    node.addEventListener('click', () => {
      const press = !live.viewOnly && map.pressOf(thing, live.states)
      if (press) live.control(thing.id, press.control, press.service)
      else if (now.area !== area) go(area)
      else if (thing.kind === 'printer') home.open('printers')
      else side.querySelector(thing.kind === 'camera' ? '.cam' : 'h2')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    let seen = ''
    const eyes = sensorsOf(thing, sensors, live.reg), door = thing.kind === 'door' ? [thing] : []
    onStage.push(() => {
      const v = map.thingNow(thing, live.states), sees = eyes.length + door.length > 0 && motionLeft(eyes, door) > 0, key = JSON.stringify([v, sees])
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
    shapes.replaceChildren(); walks.replaceChildren(); marks.replaceChildren(); whole.hidden = !now.area
    if (!floor) return
    if (shownPlan !== floor.id) { shownPlan = floor.id; if (skin.plan) sheet.replaceChildren(planPicture(floor)); else planStation(floor) }
    sheet.setAttribute('aria-label', `Floor plan, ${floor.name}`)
    const allDoors = map.doorsOn(plan(), home.rooms(), live.states, live.reg, live.kit)
    for (const placedRoom of floor.rooms) {
      const { area } = placedRoom
      const { parts } = placedRoom, room = roomOf(area), here = now.area === area, blocks = parts.map(p => {
        const block = el('div', { className: 'block' }); put(block, p); shapes.append(block)
        block.addEventListener('click', () => go(area, false))
        return block
      })
      const warm = el('b'), tag = el('button', { className: `tag${here ? ' here' : ''}`, type: 'button', 'aria-label': `Zoom in to ${room.name}`, onclick: () => go(area) }, el('span', { textContent: room.name }), warm)
      put(tag, map.middleOf(parts)); marks.append(tag)
      const things = map.placed(thingsOf(area).filter(t => map.isShown(t, plan())), parts, floor)
      for (const t of things) { const node = marker(t, area, floor); node.classList.toggle('here', here); marks.append(node) }
      for (const b of blocks) b.classList.toggle('here', here)
      const own = sensors.filter(s => s.room === area), doors = doorsInto(area, allDoors, live.settings.doors); let walk = null
      onStage.push(() => {
        const r = temps.get(area) && live.states[temps.get(area)] && readTemp(live.states[temps.get(area)], live.reg.unit); text(warm, r ? `${Math.round(r.value)}°` : '')
        const lit = litLights(room, live.states).length > 0, left = motionLeft(own, doors)
        for (const b of blocks) b.classList.toggle('lit', lit)
        if (left > 0 && !walk) walks.append(walk = footprints(parts, floor.ratio, area.length))
        else if (left <= 0 && walk) { const old = walk; walk = null; old.classList.add('gone'); setTimeout(() => old.remove(), 800) }
      })
    }
  }
  const inFloor = f => { now.floor = f.id; now.area = null; home.address(null); drawPicks(); drawStage(); fit(true); drawSide(); live.paint() }

  function drawPicks() {
    const floor = floorNow(), all = live.map.floors
    picks.replaceChildren(choices('Floors', all.map(f => [f.id, f.name]), floor.id, id => inFloor(all.find(f => f.id === id)))); picks.hidden = all.length < 2
  }

  // Beside the map: the open room, or every room on this floor.
  function drawSide() {
    home.forget(keepFrom)
    const floor = floorNow()
    side.replaceChildren(...now.area ? roomSide() : [floorSide(floor), ...live.me?.is_admin ? [el('a', { className: 'btn map-set', href: '/setup/#map', textContent: 'Set up the map' })] : []])
    leftCameras()
  }
  function roomSide() {
    const view = home.roomView(roomOf(now.area)); view.querySelector('h2').tabIndex = -1
    return [view]
  }
  function floorSide(floor) {
    const list = floor.rooms.map(r => roomOf(r.area)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    if (!list.length) return el('section', { className: 'panel card' }, el('h2', { textContent: 'No rooms here yet' }), el('p', { className: 'soft', textContent: 'An administrator can draw them on the setup page.' }))
    return el('section', { className: 'panel card floor-rooms' }, el('h2', { textContent: floor.name }), el('ul', {}, ...list.map(r => {
      const note = el('small'), warm = el('strong')
      onPaint(() => {
        const s = live.states, lit = litLights(r, s).length, m = motionNow(sensors.filter(x => x.room === r.id), live.moved, s).recent[0], t = temps.get(r.id) && s[temps.get(r.id)] && readTemp(s[temps.get(r.id)], live.reg.unit)
        const open = r.readings.filter(id => ['door', 'window', 'garage_door', 'opening'].includes(s[id]?.attributes.device_class) && s[id].state === 'on').length, loose = r.controls.filter(id => id.startsWith('lock.') && !isDown(s[id]) && s[id].state !== 'locked').length
        text(note, [lit && `${lit} light${lit > 1 ? 's' : ''} on`, open && `${open} open`, loose && 'unlocked', m && (m.on ? 'motion now' : `motion ${ago(m.at)}`)].filter(Boolean).join(', ') || 'Quiet'); text(warm, t ? `${Math.round(t.value)}°` : '')
      })
      return el('li', {}, el('button', { onclick: () => go(r.id) }, el('span', {}, el('b', { textContent: r.name }), note), warm))
    })))
  }

  const page = el('div', { className: 'station-page' }, stage, side)
  document.onkeydown = e => { if (e.key === 'Escape' && page.isConnected && now.area && !document.querySelector('dialog[open]')) go(null) }
  keepFrom = home.marked()
  drawPicks(); drawStage(); drawSide(); requestAnimationFrame(() => fit(true))
  return [el('div', { className: 'station-top' }, title, picks), page]
}

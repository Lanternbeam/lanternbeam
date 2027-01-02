// The map of the home: which devices belong on it, where they sit and what they say. No network or page access, so it can be tested alone.
// Every place is a part of the plan's width and height, from 0 to 1. A room is one or more rectangles.
import { controlsFor, domainOf, isDown, isGroup, isLight, nameOf, printerView } from './model.js'
import { fridgeNow } from './fridge.js'

export const EMPTY = { floors: [], show: {} }
export const MOST_FLOORS = 6
const KINDS = { light: 'light', switch: 'switch', input_boolean: 'switch', humidifier: 'switch', siren: 'switch', fan: 'fan', lock: 'lock', cover: 'cover', valve: 'cover', climate: 'climate', media_player: 'media', vacuum: 'vacuum', lawn_mower: 'vacuum' }
const SENSES = { door: 'door', garage_door: 'door', opening: 'door', window: 'window', motion: 'motion', occupancy: 'motion', smoke: 'alarm', moisture: 'alarm', gas: 'alarm', carbon_monoxide: 'alarm' }

// Every device of a room that can be on the map. `usual` says whether it is there unless an administrator chose otherwise.
// Equipment with many switches of its own, such as a speaker or a refrigerator, would only clutter the map, so those wait to be chosen.
export function thingsIn(room, states, reg, kit) {
  const deviceOf = new Map(reg.entities.map(e => [e.entity_id, e.device_id])), switches = new Map(), out = []
  for (const id of room.controls) if (KINDS[domainOf(id)] === 'switch') switches.set(deviceOf.get(id), (switches.get(deviceOf.get(id)) || 0) + 1)
  for (const id of room.controls) {
    const kind = isLight(room, id) ? 'light' : KINDS[domainOf(id)]
    if (!kind) continue
    const lone = kind !== 'switch' || !deviceOf.get(id) || switches.get(deviceOf.get(id)) === 1
    out.push({ id, kind, name: nameOf(states[id]), usual: lone && !(kind === 'light' && isGroup(states[id], states)) })
  }
  for (const id of room.readings) { const kind = domainOf(id) === 'binary_sensor' && SENSES[states[id].attributes.device_class]; if (kind) out.push({ id, kind, name: nameOf(states[id]), usual: !kit.fridge?.doors.includes(id) }) }
  for (const id of room.cameras) out.push({ id, kind: 'camera', name: nameOf(states[id]), usual: true })
  const areaOf = id => reg.devices.find(d => d.id === id)?.area_id
  for (const p of kit.printers) if (areaOf(p.id) === room.id) out.push({ id: `printer.${p.id}`, kind: 'printer', name: p.name, printer: p, usual: true })
  if (kit.fridge && areaOf(kit.fridge.device) === room.id) out.push({ id: kit.fridge.plug, kind: 'fridge', name: 'Refrigerator', fridge: kit.fridge, usual: true })
  return out
}
export const isShown = (thing, map) => map.show[thing.id] ?? thing.usual

// Every door sensor that is on the map, with the room it belongs to.
export function doorsOn(map, rooms, states, reg, kit) {
  const out = new Map()
  for (const f of map.floors) for (const { area } of f.rooms) { const room = rooms.find(r => r.id === area); if (room) for (const t of thingsIn(room, states, reg, kit)) if (t.kind === 'door' && isShown(t, map)) out.set(t.id, { id: t.id, name: t.name, room: area }) }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// What a device says on the map. `on` lights it up and `alert` asks for attention.
export function thingNow({ id, kind, printer, fridge }, states) {
  if (printer) { const v = printerView(printer, states); return { on: v.active, alert: v.raw === 'failed', down: !v.online, says: v.active && v.progress !== null ? `${v.status}, ${Math.round(v.progress)}%` : v.status } }
  if (fridge) { const v = fridgeNow(fridge, states); return { on: v.ok, alert: !v.ok, down: false, says: v.title } }
  const s = states[id], value = s?.state
  if (isDown(s)) return { on: false, alert: false, down: true, says: 'Not responding' }
  const is = (on, yes, no, alert = false) => ({ on, alert: on && alert, down: false, says: on ? yes : no })
  switch (kind) {
    case 'lock': return is(value !== 'locked', value === 'unlocked' ? 'Unlocked' : 'Not locked', 'Locked', true)
    case 'cover': return is(value !== 'closed', 'Open', 'Closed', ['garage', 'door', 'gate'].includes(s.attributes.device_class))
    case 'door': case 'window': return is(value === 'on', 'Open', 'Closed', true)
    case 'motion': return is(value === 'on', 'Motion', 'No motion')
    case 'alarm': return is(value === 'on', 'Alarm', 'OK', true)
    case 'camera': return is(false, '', 'Camera')
    case 'media': return is(['playing', 'buffering', 'on'].includes(value), value === 'playing' ? 'Playing' : 'On', 'Quiet')
    case 'climate': return is(value !== 'off', s.attributes.current_temperature != null ? `${s.attributes.current_temperature}°` : 'On', 'Off')
    case 'vacuum': return is(['cleaning', 'mowing', 'returning'].includes(value), 'Running', 'Idle')
    default: return s.waiting ? { ...is(value === 'on', 'Turning on', 'Turning off'), waiting: true } : is(value === 'on', 'On', 'Off')
  }
}

// What a press does right on the map: a light, switch or fan flips, and a lock or door offers its next step. Anything else opens the room.
export function pressOf({ id, kind }, states) {
  const s = states[id]
  if (isDown(s)) return null
  const [first] = controlsFor(s)
  if (['light', 'switch', 'fan'].includes(kind)) return first?.kind === 'toggle' ? { control: first, service: first.on ? first.offService : first.onService } : null
  if (['lock', 'cover'].includes(kind)) { const next = controlsFor(s).find(c => c.kind === 'button' && !c.off); return next ? { control: next, service: next.service } : null }
  return null
}

export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const tidy = v => Math.round(v * 10000) / 10000
export function boxOf(parts) {
  const x = Math.min(...parts.map(p => p[0])), y = Math.min(...parts.map(p => p[1]))
  return [x, y, Math.max(...parts.map(p => p[0] + p[2])) - x, Math.max(...parts.map(p => p[1] + p[3])) - y]
}
const biggest = parts => parts.reduce((a, b) => b[2] * b[3] > a[2] * a[3] ? b : a)
export const middleOf = parts => { const [x, y, w, h] = biggest(parts); return [x + w / 2, y + h / 2] }

// Places for devices that nobody has placed yet: in rows above and below the room's name, which is in the middle.
export function spread(parts, n, ratio) {
  if (!n) return []
  const [x, y, w, h] = biggest(parts), wide = w * ratio / h, rows = clamp(Math.ceil(Math.sqrt(n / wide)), 1, n), top = Math.floor(rows / 2), low = rows - top
  const lines = [...Array(top).keys()].map(i => (i + 1) * .38 / (top + 1)).concat([...Array(low).keys()].map(i => .62 + (i + 1) * .38 / (low + 1)))
  const out = []
  for (let r = 0, left = n; r < rows; r++) { const here = Math.ceil(left / (rows - r)); for (let i = 0; i < here; i++) out.push([tidy(x + w * (i + 1) / (here + 1)), tidy(y + h * lines[r])]); left -= here }
  return out
}
// Where each device of a room is on this floor: where it was put, or a place of its own.
export function placed(things, parts, floor) {
  const loose = things.filter(t => !floor.spots[t.id]), places = spread(parts, loose.length, floor.ratio)
  return things.map(t => ({ ...t, at: floor.spots[t.id] || places[loose.indexOf(t)] }))
}

// Size and place of the whole plan, in pixels, so that a box on it fills the window. Without a box the whole floor is shown.
export function viewOf(wide, high, ratio, box = null, room = .84, most = 7) {
  const w = Math.min(wide, high * ratio), h = w / ratio
  if (!box) return { width: w, height: h, left: (wide - w) / 2, top: (high - h) / 2 }
  const [x, y, bw, bh] = box, z = clamp(Math.min(wide * room / (bw * w), high * room / (bh * h)), 1, most)
  return { width: w * z, height: h * z, left: wide / 2 - (x + bw / 2) * w * z, top: high / 2 - (y + bh / 2) * h * z }
}

// A rectangle between two points, and one with a corner moved. A room can't be turned inside out or shrink to nothing.
export const SMALL = .012
export function drawnPart([ax, ay], [bx, by]) {
  const x = clamp(Math.min(ax, bx)), y = clamp(Math.min(ay, by)), w = clamp(Math.max(ax, bx)) - x, h = clamp(Math.max(ay, by)) - y
  return w < SMALL || h < SMALL ? null : [x, y, w, h].map(tidy)
}
export function resized([x, y, w, h], corner, [px, py]) {
  const left = corner % 2 === 0, up = corner < 2, right = x + w, low = y + h
  const a = left ? clamp(px, 0, right - SMALL) : x, b = up ? clamp(py, 0, low - SMALL) : y, c = left ? right : clamp(px, x + SMALL), d = up ? low : clamp(py, y + SMALL)
  return [a, b, c - a, d - b].map(tidy)
}
export const shifted = ([x, y, w, h], dx, dy) => [tidy(clamp(x + dx, 0, 1 - w)), tidy(clamp(y + dy, 0, 1 - h)), w, h]

// Changes to the map. Each gives back a new map and leaves the old one alone, so a save that is still on its way is not disturbed.
const onFloor = (map, id, change) => ({ ...map, floors: map.floors.map(f => f.id === id ? { ...f, ...change(f) } : f) })
export const withFloor = (map, id, change) => onFloor(map, id, () => change)
export const withoutFloor = (map, id) => ({ ...map, floors: map.floors.filter(f => f.id !== id) })
export const newFloorId = map => { for (let n = 1; ; n++) if (!map.floors.some(f => f.id === `f${n}`)) return `f${n}` }
export const withPart = (map, id, area, part) => onFloor(map, id, f => ({ rooms: f.rooms.some(r => r.area === area) ? f.rooms.map(r => r.area === area ? { ...r, parts: [...r.parts, part] } : r) : [...f.rooms, { area, parts: [part] }] }))
export const withParts = (map, id, area, parts) => onFloor(map, id, f => ({ rooms: parts.length ? f.rooms.map(r => r.area === area ? { ...r, parts } : r) : f.rooms.filter(r => r.area !== area) }))
export const withSpot = (map, id, thing, at) => onFloor(map, id, f => ({ spots: { ...f.spots, [thing]: at.map(v => tidy(clamp(v))) } }))
export const withShown = (map, thing, on) => { const show = { ...map.show }; if (on === thing.usual) delete show[thing.id]; else show[thing.id] = on; return { ...map, show } }

// Whether the page writes the names of the rooms on the plan. A plan that has them already can do without.
export const hasNames = floor => floor.names !== false

// A saved copy of the whole map with its pictures, for a backup or to carry it to another page. The Worker checks everything again when it is saved.
export const packed = (map, plans) => JSON.stringify({ lanternbeam: 'map', map, plans })
export function unpacked(text) {
  try {
    const v = JSON.parse(text)
    return v.lanternbeam === 'map' && Array.isArray(v.map?.floors) && v.map.floors.length && v.map.floors.every(f => typeof v.plans?.[f.plan]?.data === 'string') ? { map: { floors: v.map.floors, show: v.map.show || {} }, plans: v.plans } : null
  } catch { return null }
}

// Motion in the last 15 minutes and the readings on the Dashboard. No network or page access, so it can be tested alone.
import { domainOf, isBambu, isDown } from './model.js'

export const WINDOW = 15 * 60000

// Motion sensors say on or off. Cameras and doorbells send events, where the state is the time of the last one.
export function buildMotion(states, reg) {
  const entities = new Map(reg.entities.map(e => [e.entity_id, e])), devices = new Map(reg.devices.map(d => [d.id, d])), areas = new Map(reg.areas.map(a => [a.area_id, a]))
  const list = []
  for (const [id, s] of Object.entries(states)) {
    const domain = domainOf(id), kind = s.attributes.device_class, entry = entities.get(id), device = devices.get(entry?.device_id)
    if (!(domain === 'binary_sensor' && ['motion', 'occupancy'].includes(kind) || domain === 'event' && ['motion', 'doorbell'].includes(kind))) continue
    // A bed's "in bed" sensor is an occupancy sensor too, but it has its own page.
    if (entry && (entry.hidden_by || entry.disabled_by || entry.entity_category) || isBambu(device) || entry?.platform === 'sleepiq') continue
    const area = areas.get(entry?.area_id || device?.area_id)
    list.push({ id, room: area?.area_id || '', name: area?.name || 'Not in a room' })
  }
  return list
}

// A camera that only heard something didn't see motion.
const seenBy = (id, attributes) => { const type = attributes?.event_type || ''; return attributes?.device_class === 'doorbell' || type === 'ring' ? 'Doorbell' : /person/.test(type) ? 'Person' : /sound/.test(type) ? null : 'Motion' }

// Keeps the last motion of each sensor. "Off" since a moment ago is no proof of motion: a restart of Home Assistant looks the same.
export function noteMotion(seen, id, state, now = Date.now()) {
  if (domainOf(id) === 'event') {
    const at = Date.parse(state.state), what = seenBy(id, state.attributes)
    if (Number.isFinite(at) && what && at >= (seen.get(id)?.at ?? 0)) seen.set(id, { at: Math.min(at, now), what, on: false })
  } else if (state.state === 'on') seen.set(id, { at: now, what: 'Motion', on: true })
  else if (seen.get(id)?.on) seen.set(id, { at: now, what: 'Motion', on: false })
}

export const motionRequest = (sensors, now = new Date()) => ({ type: 'history/history_during_period', start_time: new Date(+now - WINDOW).toISOString(), end_time: now.toISOString(), entity_ids: sensors.map(s => s.id), minimal_response: false, no_attributes: false, significant_changes_only: false })

// What was recorded before the page opened. Anything newer that is already known stays.
export function readMotion(seen, history, now = Date.now()) {
  for (const [id, rows] of Object.entries(history || {})) {
    let found = null
    if (domainOf(id) === 'event') for (const r of rows) { const at = Date.parse(r.s), what = seenBy(id, r.a); if (Number.isFinite(at) && what && at >= (found?.at ?? 0)) found = { at: Math.min(at, now), what, on: false } }
    else rows.forEach((r, i) => { if (r.s === 'on') { const next = rows[i + 1]; found = { at: next ? (next.lc ?? next.lu) * 1000 : now, what: 'Motion', on: !next } } })
    if (found && found.at > (seen.get(id)?.at ?? 0)) seen.set(id, found)
  }
}

// One line per room, newest first, and the rooms that were quiet.
export function motionNow(sensors, seen, states, now = Date.now()) {
  const rooms = new Map()
  for (const s of sensors) {
    const r = rooms.get(s.room) || { id: s.room, name: s.name, at: 0, what: '', on: false, working: false }, last = seen.get(s.id)
    rooms.set(s.room, r)
    if (!isDown(states[s.id])) r.working = true
    if (last && now - last.at <= WINDOW && last.at > r.at) Object.assign(r, last)
  }
  const all = [...rooms.values()]
  return { recent: all.filter(r => r.at).sort((a, b) => b.at - a.at), quiet: all.filter(r => !r.at && r.working && r.id), silent: all.filter(r => !r.at && !r.working && r.id) }
}
export function ago(at, now = Date.now()) { const min = Math.floor((now - at) / 60000); return min < 1 ? 'just now' : `${min} min ago` }

// Cameras that saw motion themselves a short while ago, newest first. A camera and its motion events are one device.
export const CAMERA_WINDOW = 10 * 60000
export function camerasNow(states, reg, seen, now = Date.now()) {
  const byDevice = new Map(), out = []
  for (const e of reg.entities) if (e.device_id && domainOf(e.entity_id) === 'event') { const last = seen.get(e.entity_id); if (last && last.at > (byDevice.get(e.device_id)?.at ?? 0)) byDevice.set(e.device_id, last) }
  for (const e of reg.entities) {
    const last = byDevice.get(e.device_id)
    if (domainOf(e.entity_id) === 'camera' && states[e.entity_id] && !e.hidden_by && !e.disabled_by && last && now - last.at <= CAMERA_WINDOW) out.push({ id: e.entity_id, ...last })
  }
  return out.sort((a, b) => b.at - a.at)
}

// Home Assistant doesn't say which rooms are outdoors, so the room's name settles it.
const OUTDOORS = /\b(front|back|side|yard|backyard|porch|patio|deck|garden|driveway|roof|pool|outside|outdoors?)\b/i
export function splitTemps(temps, leaveOut = []) {
  const out = [], inside = [], weather = []
  for (const room of temps.rooms) for (const item of room.items) {
    if (leaveOut.includes(item.id) || item.damp) continue
    const at = { ...item, room: room.name === 'Not in a room' ? item.name : room.name }
    if (domainOf(item.id) === 'weather') weather.push({ ...at, room: 'Weather report' })
    else (OUTDOORS.test(room.id ? room.name : item.name) ? out : inside).push(at)
  }
  // Two sensors in one room need their own names.
  for (const list of [out, inside]) for (const t of list) t.label = list.filter(o => o.room === t.room).length > 1 ? `${t.room}, ${t.name}` : t.room
  weather.forEach(t => { t.label = t.room })
  // The weather report is a forecast for the area, so it only stands in when no sensor is outside.
  return { out: out.length ? out : weather, inside }
}

// The header shows an outdoor sensor beside the weather report. The report is named after its entity in Home Assistant, unless that is just "Home".
export function airNow(temps, states, read) {
  const { out } = splitTemps(temps), sensors = out.filter(t => domainOf(t.id) !== 'weather'), report = temps.rooms.flatMap(r => r.items).find(t => domainOf(t.id) === 'weather')
  const sensor = sensors.find(t => read(states[t.id])) || sensors[0], called = report ? String(states[report.id]?.attributes.friendly_name || '').replace(/\bforecast\b/i, '').trim() : ''
  return [sensor && { id: sensor.id, label: 'Outside' }, report && { id: report.id, label: !called || /^home$/i.test(called) ? 'Weather' : called }].filter(Boolean)
}

export function buildDoors(states, reg, leaveOut = []) {
  const entities = new Map(reg.entities.map(e => [e.entity_id, e])), shown = id => { const e = entities.get(id); return !(e && (e.hidden_by || e.disabled_by || e.entity_category)) && !leaveOut.includes(id) }
  const ids = Object.keys(states).filter(shown)
  return { locks: ids.filter(id => domainOf(id) === 'lock').sort(), doors: ids.filter(id => domainOf(id) === 'binary_sensor' && ['door', 'garage_door', 'opening'].includes(states[id].attributes.device_class)).sort() }
}

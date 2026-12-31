// Footprints on the map: they walk around in a room while something moves there. No network or page access, so it can be tested alone.
// Every place is a part of the plan's width and height, from 0 to 1.
import { isDown } from './model.js'
import { tidy } from './map.js'

// How long they stay after the last motion, in seconds, as chosen in the Settings tab. The last second of it is for fading out.
export const WALKS = [5, 10, 15, 20, 25, 30], PACE = 450

// For how many more milliseconds someone walks: Infinity while a sensor reports motion, 0 when it is quiet. A camera reports only a moment, so that moment counts as the end. Every new report starts the time again.
export function walksFor(sensors, seen, states, seconds, now = Date.now()) {
  return Math.max(0, ...sensors.map(({ id }) => { const last = seen.get(id); return !last || isDown(states[id]) ? 0 : last.on ? Infinity : last.at + seconds * 1000 - 1000 - now }))
}

// The sensors that belong to a device on the map: the device itself, or the motion events of a camera, which are separate from its picture.
export function sensorsOf(thing, sensors, reg) {
  const deviceOf = new Map(reg.entities.map(e => [e.entity_id, e.device_id])), device = thing.kind === 'camera' && deviceOf.get(thing.id)
  return sensors.filter(s => s.id === thing.id || device && deviceOf.get(s.id) === device)
}

// A door that opens or closes is a moment too, however long it stays open after that. The first look only learns how it stands, and a sensor that was gone for a while didn't move the door.
const DOORS = ['door', 'garage_door', 'opening']
export function noteDoor(seen, id, state, now = Date.now()) {
  if (!DOORS.includes(state.attributes.device_class) || !['on', 'off'].includes(state.state)) return
  const last = seen.get(id)
  if (last?.state === state.state) return
  const at = Date.parse(state.last_changed)
  seen.set(id, { state: state.state, at: last ? Math.min(Number.isFinite(at) ? at : now, now) : 0, on: false })
}
// The doors that bring footprints to a room: its own ones, unless the Settings tab says another room or none.
export const doorsInto = (area, doors, chosen) => doors.filter(d => (chosen[d.id] ?? d.room) === area)

// A round through the biggest part of the room, a little uneven so it looks like someone wandering. `long` is the length of a foot as a part of the plan's height.
export function stepsIn(parts, ratio, seed = 0) {
  const [x, y, w, h] = parts.reduce((a, b) => b[2] * b[3] > a[2] * a[3] ? b : a), wide = w * ratio, long = Math.min(.024, Math.min(wide, h) * .24)
  // Measured in plan heights, so a step is as long across as it is down.
  const a = Math.max(wide / 2 - long * 1.1, long * .2), b = Math.max(h / 2 - long * 1.1, long * .2), at = t => { const r = .86 + .14 * Math.sin(3 * t + seed); return [a * r * Math.cos(t), b * r * Math.sin(t)] }
  const way = [], MANY = 720
  let far = 0
  for (let i = 0; i <= MANY; i++) { const p = at(i / MANY * 2 * Math.PI); if (i) far += Math.hypot(p[0] - way[i - 1].p[0], p[1] - way[i - 1].p[1]); way.push({ p, far }) }
  const n = 2 * Math.min(20, Math.max(4, Math.round(far / (long * 1.25) / 2)))
  const steps = [...Array(n).keys()].map(i => {
    const k = Math.max(1, way.findIndex(s => s.far >= far * (i + .5) / n)), [px, py] = way[k].p, [qx, qy] = way[k - 1].p, turn = Math.atan2(py - qy, px - qx), left = i % 2 === 0, off = long * .27 * (left ? -1 : 1)
    return { at: [tidy(x + w / 2 + (px - Math.sin(turn) * off) / ratio), tidy(y + h / 2 + py + Math.cos(turn) * off)], turn: Math.round(turn * 180 / Math.PI + 90), left }
  })
  return { long: tidy(long), steps }
}

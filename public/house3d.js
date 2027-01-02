// The 3D map: which rooms and devices are on it and where. No network or page access, so it can be tested alone. house3dscene.js draws it and house3dview.js is the page.
// Every place is in feet: x from left to right, d from the front of the home to the back, and y up from the floor. docs/3d-map.md describes the whole file.
import { isShown, thingsIn } from './map.js'

const round = v => Math.round(v * 100) / 100
// How high a device hangs when nobody has placed it.
const HIGH = { light: 4.5, camera: 4.5, motion: 4.5, lock: 3, door: 3.5, window: 3, cover: 3, climate: 4, media: 3, printer: 3, fridge: 5.5, vacuum: .5 }

// Places for devices that nobody has placed: in rings around the middle of the room.
export function ring(n, [x, d], size) {
  return Array.from({ length: n }, (_, i) => { const lap = Math.floor(i / 8), here = Math.min(8, n - lap * 8), a = (i % 8) / here * Math.PI * 2 + lap * .4, r = Math.max(1, size * .42 - lap * 1.4); return [round(x + Math.cos(a) * r), round(d + Math.sin(a) * r)] })
}

// Every device on the map. Two places may belong to one room of Home Assistant, such as a kitchen and its breakfast corner: its loose devices go to the first.
export function devicesOn(house, rooms, states, reg, kit, map) {
  const out = []
  for (const [place, r] of house.rooms.entries()) {
    if (house.rooms.findIndex(o => o.area === r.area) !== place) continue
    const room = rooms.find(o => o.id === r.area)
    if (!room) continue
    const things = thingsIn(room, states, reg, kit).filter(t => isShown(t, map || { show: {} })), loose = things.filter(t => !house.spots[t.id]), spots = ring(loose.length, r.at, r.size)
    for (const t of things) { const at = house.spots[t.id] || [...spots[loose.indexOf(t)], HIGH[t.kind] ?? 3]; out.push({ ...t, area: r.area, at, place: nearest(house, at, r.area) }) }
  }
  return out
}
// The place a spot is in, among those of one room of Home Assistant, or among all.
export function nearest(house, [x, d], area = null, most = Infinity) {
  let best = -1, far = most
  for (const [i, r] of house.rooms.entries()) { if (area !== null && r.area !== area) continue; const n = Math.hypot(r.at[0] - x, r.at[1] - d) / (area === null ? r.size : 1); if (n < far) { far = n; best = i } }
  return best
}
// The lights that light up a place: those standing in it.
export const lightsAt = (devices, place) => devices.filter(t => t.kind === 'light' && t.place === place).map(t => t.id)
export const withSpot = (house, id, at) => ({ ...house, spots: { ...house.spots, [id]: at.map(round) } })

export const packed = house => JSON.stringify({ lanternbeam: '3d-map', house })
export function unpacked(text) {
  try { const v = JSON.parse(text); return v.lanternbeam === '3d-map' && Array.isArray(v.house?.parts) && Array.isArray(v.house.rooms) ? { spots: {}, corners: [], ...v.house } : null } catch { return null }
}

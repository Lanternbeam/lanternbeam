// The order someone chose for the Lights page: floors, rooms and lights, and the lights they put in another room. It only changes what that person sees. No network or page access, so it can be tested alone.
import { byFloor } from './lights.js'

// Where Home Assistant keeps it, with the account of the person, so it is the same on each of their devices.
export const KEY = 'lanternbeam-lights'
const MOST = 2000
const names = v => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && x.length <= 255))].slice(0, MOST) : []
// What is kept may be missing, old or damaged. null means the usual order.
export function tidy(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const moved = v.moved && typeof v.moved === 'object' && !Array.isArray(v.moved) ? Object.entries(v.moved).filter(([id, to]) => id.length <= 255 && typeof to === 'string' && to.length <= 255).slice(0, MOST) : []
  const order = { floors: names(v.floors), rooms: names(v.rooms), lights: names(v.lights), moved: Object.fromEntries(moved) }
  return order.floors.length || order.rooms.length || order.lights.length || moved.length ? order : null
}

// What isn't in the list yet, such as a new light, comes after the rest in the usual order.
function sorted(items, list, idOf) {
  const at = new Map(list.map((id, i) => [id, i])), rank = x => at.get(idOf(x)) ?? Infinity
  return items.map((x, i) => [x, i]).sort(([a, i], [b, j]) => { const p = rank(a), q = rank(b); return p === q ? i - j : p - q }).map(([x]) => x)
}

// The page from top to bottom: floors with their rooms, and the lights in each room. `rooms` are those of buildLights. A room that gave all its lights away is left out.
export function arranged(rooms, reg, order) {
  if (!order) return byFloor(rooms, reg)
  const known = new Set(rooms.map(r => r.id)), all = rooms.map(r => ({ ...r, lights: [] })), by = new Map(all.map(r => [r.id, r]))
  for (const r of rooms) for (const id of r.lights) by.get(known.has(order.moved[id]) ? order.moved[id] : r.id).lights.push(id)
  for (const r of all) r.lights = sorted(r.lights, order.lights, id => id)
  return sorted(byFloor(all.filter(r => r.lights.length), reg).map(f => ({ ...f, rooms: sorted(f.rooms, order.rooms, r => r.id) })), order.floors, f => f.id)
}

// The order as it is on the page now. What is out of sight at the moment, such as a light whose integration is being restarted, keeps its place behind it.
export function orderOf(groups, was) {
  const rooms = groups.flatMap(f => f.rooms), with_ = (now, old = []) => [...now, ...old.filter(id => !now.includes(id))].slice(0, MOST)
  return { floors: with_(groups.map(f => f.id), was?.floors), rooms: with_(rooms.map(r => r.id), was?.rooms), lights: with_(rooms.flatMap(r => r.lights), was?.lights), moved: { ...was?.moved } }
}
// Puts one light in another room on the page, at its end. Its own room takes it back.
export function putIn(order, id, room, home) {
  const moved = { ...order.moved }; if (room === home) delete moved[id]; else moved[id] = room
  return { ...order, lights: [...order.lights.filter(x => x !== id), id], moved }
}
export const homeOf = (rooms, id) => rooms.find(r => r.lights.includes(id))?.id

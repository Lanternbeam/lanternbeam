// Checks the map an administrator saves: floors, where each room is on its plan, and where devices sit. Gives back only what is known, or null when any of it is wrong.
// Every place is a part of the plan's width and height, from 0 to 1, so a plan can be swapped for a sharper picture of the same drawing.
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const isName = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 40 && !/[\u0000-\u001f\u007f]/.test(v)
const isPart = v => typeof v === 'number' && v >= 0 && v <= 1
const isArea = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,255}$/.test(v)
const isThing = v => v.length <= 255 && /^[a-z_]+\.[A-Za-z0-9_-]+$/.test(v)
const few = (v, most, ok) => isObject(v) && Object.keys(v).length <= most && Object.entries(v).every(([k, x]) => isThing(k) && ok(x))
export const isPlan = v => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v)

const isRoom = r => isObject(r) && isArea(r.area) && Array.isArray(r.parts) && r.parts.length > 0 && r.parts.length <= 8 && r.parts.every(p => Array.isArray(p) && p.length === 4 && p.every(isPart) && p[2] > 0 && p[3] > 0)
const isFloor = f => isObject(f) && typeof f.id === 'string' && /^[a-z0-9]{1,16}$/.test(f.id) && isName(f.name) && isPlan(f.plan) && typeof f.ratio === 'number' && f.ratio >= 0.1 && f.ratio <= 10 && typeof f.pale === 'boolean' && ['boolean', 'undefined'].includes(typeof f.names)
  && Array.isArray(f.rooms) && f.rooms.length <= 60 && f.rooms.every(isRoom) && few(f.spots, 400, p => Array.isArray(p) && p.length === 2 && p.every(isPart))

export function checkedMap(v) {
  const ok = isObject(v) && Array.isArray(v.floors) && v.floors.length <= 6 && v.floors.every(isFloor) && new Set(v.floors.map(f => f.id)).size === v.floors.length && few(v.show, 600, x => typeof x === 'boolean')
  return ok ? { floors: v.floors.map(f => ({ id: f.id, name: f.name.trim(), plan: f.plan, ratio: f.ratio, pale: f.pale, ...f.names === false && { names: false }, rooms: f.rooms.map(r => ({ area: r.area, parts: r.parts.map(p => [...p]) })), spots: { ...f.spots } })), show: { ...v.show } } : null
}

// A picture that is what it says it is. One row in the storage holds up to 2 MB.
export const MOST_PLAN = 1400000
const STARTS = { 'image/png': 'iVBORw0KGgo', 'image/jpeg': '/9j/', 'image/webp': 'UklGR' }
export const checkedPlan = v => isObject(v) && Object.hasOwn(STARTS, v.type) && typeof v.data === 'string' && v.data.length <= MOST_PLAN && v.data.startsWith(STARTS[v.type]) && /^[A-Za-z0-9+/]+={0,2}$/.test(v.data) ? { type: v.type, data: v.data } : null

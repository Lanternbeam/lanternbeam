// Checks the 3D map an administrator saves. Gives back only what is known, or null when any of it is wrong. docs/3d-map.md describes the file.
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 500
const nums = (v, n) => Array.isArray(v) && v.length === n && v.every(num)
const name = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 40 && !/[\u0000-\u001f\u007f]/.test(v)
export const STUFF = ['wall', 'cap', 'trim', 'base', 'glass', 'tile', 'wood', 'carpet', 'planks', 'stone', 'rug', 'sun', 'round']
const stuff = v => typeof v === 'string' && (STUFF.includes(v) || /^#[0-9a-f]{6}$/.test(v))
const shape = v => Array.isArray(v) && v.length >= 3 && v.length <= 80 && v.every(p => nums(p, 2))
const gaps = v => Array.isArray(v) && v.length <= 20 && v.every(g => Array.isArray(g) && g.length === 3 && num(g[0]) && num(g[1]) && ['gap', 'window', 'high', 'door', 'white'].includes(g[2]))
// Each part of the drawing is a list: its kind, then its values.
const PARTS = {
  floor: [stuff, shape, num], wall: [v => nums(v, 2), v => nums(v, 2), gaps], box: [stuff, v => nums(v, 2), v => nums(v, 3), num, num],
  post: [stuff, v => nums(v, 2), num, num, num, num], block: [stuff, shape, num, num], mat: [stuff, v => nums(v, 2), v => nums(v, 2), num, v => typeof v === 'boolean'], rail: [stuff, v => nums(v, 3), v => nums(v, 3), num],
}
const part = p => Array.isArray(p) && Object.hasOwn(PARTS, p[0]) && p.length === PARTS[p[0]].length + 1 && PARTS[p[0]].every((ok, i) => ok(p[i + 1]))
const room = r => isObject(r) && typeof r.area === 'string' && /^[A-Za-z0-9_-]{1,255}$/.test(r.area) && name(r.name) && nums(r.at, 2) && num(r.size) && r.size >= 1 && r.size <= 200
const size = v => nums(v, 4) && v[2] - v[0] >= 1 && v[3] - v[1] >= 1

export const MOST_HOUSE = 400000
export function checkedHouse(v) {
  const ok = isObject(v) && size(v.bounds) && Array.isArray(v.parts) && v.parts.length <= 3000 && v.parts.every(part) && Array.isArray(v.rooms) && v.rooms.length > 0 && v.rooms.length <= 60 && v.rooms.every(room)
    && Array.isArray(v.corners) && v.corners.length <= 20 && v.corners.every(p => nums(p, 2)) && isObject(v.spots) && Object.keys(v.spots).length <= 400 && Object.entries(v.spots).every(([id, p]) => id.length <= 255 && /^[a-z_]+\.[A-Za-z0-9_-]+$/.test(id) && nums(p, 3))
  return ok ? { bounds: [...v.bounds], corners: v.corners.map(p => [...p]), parts: v.parts, rooms: v.rooms.map(r => ({ area: r.area, name: r.name.trim(), at: [...r.at], size: r.size })), spots: { ...v.spots } } : null
}

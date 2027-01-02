// Lights by room and floor. No network or page access, so it can be tested alone.
import { domainOf, isBambu, isDown, isGroup, lightSwitches, nameOf } from './model.js'

// Where Home Assistant has no floor for a room, these words in a room's name or a Hue zone's name settle it.
const LEVELS = [/\b(1st|first|ground|main)\b|downstairs/i, /\b(2nd|second)\b|upstairs/i, /\b(3rd|third)\b|attic/i, /basement|cellar/i]
const levelOf = name => LEVELS.findIndex(r => r.test(name))

const floorsOf = reg => [...(reg.floors || [])].sort((a, b) => (a.level ?? levelOf(a.name)) - (b.level ?? levelOf(b.name)) || a.name.localeCompare(b.name)).map(f => ({ id: f.floor_id, name: f.name }))
const floorNamed = (floors, name) => { const at = levelOf(name); return at < 0 ? null : floors.find(f => levelOf(f.name) === at)?.id || null }

// The room list: lowest floor first, rooms by name inside each. Rooms without a floor come last.
export function byFloor(rooms, reg) {
  const floors = floorsOf(reg), areas = new Map(reg.areas.map(a => [a.area_id, a])), at = r => { const id = areas.get(r.id)?.floor_id; return floors.some(f => f.id === id) ? id : r.id ? floorNamed(floors, r.name) : null }
  const sorted = [...rooms].sort((a, b) => !a.id - !b.id || a.name.localeCompare(b.name, undefined, { numeric: true })), placed = floors.map(f => ({ ...f, rooms: sorted.filter(r => at(r) === f.id) })).filter(f => f.rooms.length), rest = sorted.filter(r => !at(r))
  return [...placed, ...rest.length ? [{ id: '', name: placed.length ? 'Other' : '', rooms: rest }] : []]
}

export function buildLights(states, reg) {
  const entities = new Map(reg.entities.map(e => [e.entity_id, e])), devices = new Map(reg.devices.map(d => [d.id, d])), areas = new Map(reg.areas.map(a => [a.area_id, a]))
  const floors = floorsOf(reg), floorFor = name => floorNamed(floors, name)
  const rooms = new Map(), zones = [], lamps = lightSwitches(states, reg)
  for (const [id, state] of Object.entries(states)) {
    if (domainOf(id) !== 'light' && !lamps.has(id)) continue
    const entry = entities.get(id), device = devices.get(entry?.device_id)
    // The lights on network equipment are settings of the network, so no light switch here reaches them.
    if (entry && (entry.hidden_by || entry.entity_category || entry.platform === 'unifi') || isBambu(device)) continue
    const area = areas.get(entry?.area_id || device?.area_id), key = area?.area_id || ''
    const group = isGroup(state, states)
    if (group && !area) { zones.push(state); continue }
    if (!rooms.has(key)) rooms.set(key, { id: key, name: area?.name || 'Not in a room', floor: area?.floor_id || null, lights: [], group: null })
    if (group) rooms.get(key).group = id; else rooms.get(key).lights.push(id)
  }
  for (const room of rooms.values()) {
    // A group that reaches outside its room is not this room's switch.
    if (room.group && !states[room.group].attributes.entity_id.every(id => room.lights.includes(id) || !states[id])) room.group = null
    if (!room.floor && room.id) room.floor = floorFor(room.name)
    if (!room.floor && room.id) {
      const found = new Set(zones.filter(z => room.lights.some(id => z.attributes.entity_id.includes(id))).map(z => floorFor(nameOf(z))).filter(Boolean))
      if (found.size === 1) room.floor = [...found][0]
    }
    room.lights.sort((a, b) => nameOf(states[a]).localeCompare(nameOf(states[b]), undefined, { numeric: true }))
  }
  const list = [...rooms.values()].filter(r => r.lights.length).sort((a, b) => !a.id - !b.id || a.name.localeCompare(b.name, undefined, { numeric: true }))
  return { floors: floors.filter(f => list.some(r => r.floor === f.id)), rooms: list, unplaced: list.filter(r => !r.floor) }
}

// The lights that have to change to get all of them on or off. What doesn't respond is left out, so the rest still goes.
export const toChange = (ids, states, to) => ids.filter(id => to === 'off' ? states[id]?.state === 'on' : !isDown(states[id]) && states[id].state !== 'on')
// The devices of a room, sorted for its card on the Devices page: each light by itself, the room's own light (such as a Hue room, which reaches all of them) and the rest. Without a light of its own there is nothing to open or close. `lights` is what buildLights gave.
export function cardOf(ids, room, lights) {
  const found = lights.rooms.find(r => r.id === room), own = (found?.lights || []).filter(id => ids.includes(id)), group = own.length && ids.includes(found.group) ? found.group : null
  return { lights: own, group, rest: ids.filter(id => id !== group && !own.includes(id)) }
}

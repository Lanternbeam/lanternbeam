// Which cameras view only people see on this page. An administrator picks them in the People tab, and the Worker keeps the choice.
// Home Assistant has no such setting: it shows every camera to anyone who can sign in there. No network or page access, so it can be tested alone.
import { nameOf } from './model.js'

const isCamera = id => id.startsWith('camera.')

// null: nobody has chosen yet, so all of them. A list: only those, so a camera added later stays hidden until it is turned on.
// Anything else means the choice isn't known, and then no camera is shown.
export const mayShow = (id, allowed) => allowed === null || Array.isArray(allowed) && allowed.includes(id)

// Takes the hidden cameras out before any tab sees them, so no tab can forget to.
export function withoutHidden(states, reg, allowed) {
  if (allowed === null) return [states, reg]
  const keep = id => !isCamera(id) || mayShow(id, allowed)
  return [Object.fromEntries(Object.entries(states).filter(([id]) => keep(id))), reg && { ...reg, entities: reg.entities.filter(e => keep(e.entity_id)) }]
}

export function listCameras(states, reg) {
  const areas = new Map(reg.areas.map(a => [a.area_id, a.name])), devices = new Map(reg.devices.map(d => [d.id, d])), entities = new Map(reg.entities.map(e => [e.entity_id, e]))
  return Object.keys(states).filter(isCamera).map(id => {
    const entry = entities.get(id)
    return { id, name: nameOf(states[id]), room: areas.get(entry?.area_id || devices.get(entry?.device_id)?.area_id) || '' }
  }).sort((a, b) => a.name.localeCompare(b.name) || a.room.localeCompare(b.room))
}

// The first change starts from what was shown until then: every camera there is.
export const changed = (allowed, id, show, cameras) => [...new Set([...(allowed || cameras.map(c => c.id)).filter(x => x !== id), ...show ? [id] : []])].sort()

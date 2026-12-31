// The refrigerator: whether its smart plug gives it power, and what the refrigerator itself reports. No network or page access, so it can be tested alone.
import { domainOf, isDown, nameOf } from './model.js'

const FRIDGE = /refrigerator|fridge/i
// Below this, nothing is running. A refrigerator between cooling cycles still uses more. Keep in step with examples/refrigerator-automation.yaml.
export const IDLE_WATTS = 1

const number = state => { const n = isDown(state) || String(state.state).trim() === '' ? NaN : Number(state.state); return Number.isFinite(n) ? n : null }

// The plug is the one chosen in the Settings tab, or else the device named for a refrigerator with a switch and a power meter but no temperatures. The refrigerator is the one with temperatures.
export function buildFridge(states, reg, chosen = '') {
  const picked = chosen && reg.entities.find(e => e.entity_id === chosen)?.device_id
  const devices = reg.devices.filter(d => d.id === picked || FRIDGE.test(d.name_by_user || d.name || '')).map(d => {
    const own = reg.entities.filter(e => e.device_id === d.id && states[e.entity_id] && !e.disabled_by && !e.hidden_by && !e.entity_category).map(e => e.entity_id)
    const pick = (domain, kind) => own.filter(id => domainOf(id) === domain && (!kind || states[id].attributes.device_class === kind))
    return { id: d.id, name: d.name_by_user || d.name, switches: pick('switch'), power: pick('sensor', 'power')[0] || null, temps: pick('sensor', 'temperature'), doors: pick('binary_sensor', 'door') }
  })
  const plug = chosen ? devices.find(d => d.id === picked && d.power && d.switches.includes(chosen)) : devices.find(d => d.switches.length === 1 && d.power && !d.temps.length), unit = devices.find(d => d !== plug && d.temps.length)
  if (!plug) return null
  const alert = Object.keys(states).find(id => domainOf(id) === 'automation' && FRIDGE.test(nameOf(states[id]))) || null
  return { device: plug.id, plug: chosen || plug.switches[0], power: plug.power, name: unit?.name || 'Refrigerator', temps: unit?.temps || [], doors: unit?.doors || [], alert }
}

export function fridgeNow(fridge, states) {
  const plug = states[fridge.plug], watts = number(states[fridge.power]), off = plug?.state === 'off'
  const label = id => { const full = nameOf(states[id]); return full.startsWith(fridge.name + ' ') ? full.slice(fridge.name.length + 1) : full }
  const upper = s => s.charAt(0).toUpperCase() + s.slice(1), here = ids => ids.filter(id => states[id])
  const [ok, title, note] = isDown(plug) || !['on', 'off'].includes(plug.state) ? [false, 'Plug not answering', 'Its outlet has no power, or the plug lost Wi-Fi.']
    : off ? [false, 'Off', 'The plug is turned off.']
    : watts !== null && watts < IDLE_WATTS ? [false, 'Not using power', 'The plug is on, but the refrigerator is using almost nothing.']
    : [true, 'Has power', watts === null ? 'The plug is on.' : `Using ${Math.round(watts)} W`]
  const temps = here(fridge.temps).map(id => ({ label: upper(label(id).replace(/\s*temperature$/i, '')), value: number(states[id]) === null ? null : `${number(states[id])}${states[id].attributes.unit_of_measurement || '°'}` }))
  const known = here(fridge.doors).filter(id => ['on', 'off'].includes(states[id].state)), open = known.filter(id => states[id].state === 'on').map(id => upper(label(id)))
  const alert = states[fridge.alert]
  return { ok, off, title, note, temps, doors: !known.length ? null : open.length ? `${open.join(', ')} open` : 'Closed',
    alerts: !alert ? 'Not set up in Home Assistant' : alert.state === 'on' ? 'On' : alert.state === 'off' ? 'Turned off in Home Assistant' : 'Not working, check it in Home Assistant' }
}

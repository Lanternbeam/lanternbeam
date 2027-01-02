// Sums the home up for the panels. No network or page access, so it can be tested alone.
// A null always means "not known", and the page says so instead of guessing.
import { buildPrinters, buildRooms, domainOf, isBambu, isDown, nameOf, printerView } from '../model.js'
import { buildDoors, splitTemps } from '../dashboard.js'
import { buildFridge } from '../fridge.js'
import { buildLights } from '../lights.js'
import { listPlugs, watts } from '../power.js'
import { buildSolar, solarNow } from '../solar.js'
import { buildTemps, readHumidity, readTemp } from '../temperature.js'

// What the home has. Only changes when devices come or go.
export function survey(states, reg, settings = {}) {
  const fridge = buildFridge(states, reg, settings.fridge), temps = buildTemps(states, reg), devices = new Map(reg.devices.map(d => [d.id, d])), entries = new Map(reg.entities.map(e => [e.entity_id, e]))
  const printerParts = reg.entities.filter(e => isBambu(devices.get(e.device_id))).map(e => e.entity_id)
  const { locks, doors } = buildDoors(states, reg, [...fridge?.doors || [], ...printerParts])
  const plugs = listPlugs(states, reg)
  // Wi-Fi and firewall switches would change the network, so they get no control. Metered plugs feed equipment, so they are listed apart, and only those that ask first get a switch.
  const kept = id => domainOf(id) !== 'switch' || entries.get(id)?.platform !== 'unifi' && !plugs.some(p => p.id === id) && fridge?.plug !== id
  const rooms = buildRooms(states, reg, new Set(), settings.off || []).map(r => ({ ...r, controls: r.controls.filter(kept), plugs: r.controls.filter(id => domainOf(id) === 'switch' && plugs.some(p => p.id === id)) }))
  return {
    fridge, temps, locks, doors, plugs, rooms, lights: buildLights(states, reg), printers: buildPrinters(states, reg), solar: buildSolar(states, reg),
    climates: Object.keys(states).filter(id => domainOf(id) === 'climate' && !entries.get(id)?.hidden_by),
    cameras: Object.keys(states).filter(id => domainOf(id) === 'camera' && !entries.get(id)?.hidden_by && !printerParts.includes(id)).sort((a, b) => nameOf(states[a]).localeCompare(nameOf(states[b]))),
    weather: Object.keys(states).filter(id => domainOf(id) === 'weather').sort((a, b) => isDown(states[a]) - isDown(states[b]))[0] || null,
    automations: Object.keys(states).filter(id => domainOf(id) === 'automation').sort((a, b) => nameOf(states[a]).localeCompare(nameOf(states[b]))),
  }
}

const known = s => !isDown(s) && s.state !== 'unknown'
export function lightsNow(kit, states) {
  const all = kit.lights.rooms.flatMap(r => r.lights), here = all.filter(id => known(states[id]))
  return { on: here.filter(id => states[id].state === 'on').length, known: here.length, count: all.length }
}
export function locksNow(kit, states) {
  const here = kit.locks.filter(id => known(states[id]))
  return { count: kit.locks.length, known: here.length, open: here.filter(id => states[id].state !== 'locked') }
}
export function doorsNow(kit, states) {
  const here = kit.doors.filter(id => known(states[id]))
  return { count: kit.doors.length, known: here.length, open: here.filter(id => states[id].state === 'on') }
}
// A thermostat when there is one. Without one, the average of the rooms, said as such.
export function climateNow(kit, states, unit) {
  const stat = kit.climates.find(id => known(states[id]))
  if (stat) return { kind: 'thermostat', mode: states[stat].state, temp: readTemp(states[stat], unit) }
  const inside = splitTemps(kit.temps).inside.map(t => readTemp(states[t.id], unit)).filter(Boolean)
  return inside.length ? { kind: 'rooms', rooms: inside.length, temp: { ...inside[0], value: inside.reduce((n, t) => n + t.value, 0) / inside.length } } : null
}
// Inside, outside and how damp it is inside, for the climate panel. A room's own humidity goes before the weather report's.
export function airNow(kit, states, unit) {
  const inside = climateNow(kit, states, unit)?.temp || null, parts = splitTemps(kit.temps), damp = parts.inside.map(t => readHumidity(states[t.humidity || (t.damp ? t.id : '')])).filter(v => v !== null), outside = parts.out.map(t => readTemp(states[t.id], unit)).find(Boolean) || (kit.weather ? readTemp(states[kit.weather], unit) : null)
  return { inside, outside: outside || null, damp: damp.length ? damp.reduce((a, b) => a + b, 0) / damp.length : null }
}
export function camerasNow(kit, states) { return { count: kit.cameras.length, up: kit.cameras.filter(id => known(states[id])).length } }

const SKY = { sunny: ['sun', 'Sunny'], 'clear-night': ['moon', 'Clear'], cloudy: ['cloud', 'Cloudy'], partlycloudy: ['cloud-sun', 'Partly cloudy'], rainy: ['cloud-rain', 'Rain'], pouring: ['cloud-rain', 'Heavy rain'], lightning: ['cloud-lightning', 'Lightning'], 'lightning-rainy': ['cloud-lightning', 'Thunderstorms'], fog: ['cloud-fog', 'Fog'], snowy: ['cloud-snow', 'Snow'], 'snowy-rainy': ['cloud-snow', 'Sleet'], hail: ['cloud-snow', 'Hail'], windy: ['wind', 'Windy'], 'windy-variant': ['wind', 'Windy'], exceptional: ['cloud', 'Unusual weather'] }
export const skyOf = state => SKY[state] || ['cloud', 'No report']
export function weatherNow(kit, states, unit) {
  const s = states[kit.weather]
  if (isDown(s)) return null
  const night = states['sun.sun']?.state === 'below_horizon', [icon, words] = skyOf(s.state), sensor = splitTemps(kit.temps).out.find(t => domainOf(t.id) !== 'weather' && readTemp(states[t.id], unit)), a = s.attributes
  return { icon: night && icon === 'cloud-sun' ? 'cloud-moon' : night && icon === 'sun' ? 'moon' : icon, words, night, temp: readTemp(s, unit), outside: sensor ? readTemp(states[sensor.id], unit) : null, humidity: Number.isFinite(a.humidity) ? a.humidity : null, wind: Number.isFinite(a.wind_speed) ? `${Math.round(a.wind_speed)} ${a.wind_speed_unit || ''}`.trim() : null }
}

export const printersNow = (kit, states, now) => kit.printers.map(p => ({ ...printerView(p, states, now), id: p.id, name: p.name, model: p.model, camera: p.camera || null }))
export function energyNow(kit, states) {
  const sun = kit.solar && solarNow(kit.solar, states)
  return sun ? { made: sun.made, home: sun.home, net: sun.net, reporting: sun.reporting, count: sun.count } : null
}
export const plugsNow = (kit, states) => kit.plugs.map(p => ({ id: p.id, name: p.name, on: known(states[p.id]) ? states[p.id].state === 'on' : null, w: p.power ? watts(states[p.power]) : null })).sort((a, b) => (b.w ?? -1) - (a.w ?? -1))

// What deserves a look now, most serious first.
export function attention(kit, states) {
  const out = [], locks = locksNow(kit, states), doors = doorsNow(kit, states)
  for (const id of locks.open) out.push({ text: `${nameOf(states[id])} is ${states[id].state}`, go: 'security' })
  for (const id of doors.open) out.push({ text: `${nameOf(states[id])} is open`, go: 'security' })
  for (const p of printersNow(kit, states)) if (['failed', 'pause', 'paused'].includes(p.raw)) out.push({ text: `${p.name}: ${p.status.toLowerCase()}`, go: 'printers' })
  const plug = kit.fridge && states[kit.fridge.plug]
  if (plug?.state === 'off') out.push({ text: 'The refrigerator has no power', go: 'devices' })
  const silent = locks.count - locks.known + doors.count - doors.known
  if (silent) out.push({ text: `${silent} lock or door sensor${silent === 1 ? ' is' : 's are'} not responding`, go: 'security' })
  return out
}
export function greeting(name, now = new Date()) { const h = now.getHours(); return `Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${name ? `, ${name.split(' ')[0]}` : ''}. How can I help?` }

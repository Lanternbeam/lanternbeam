// Every temperature and humidity reading, by room, with equipment kept apart. No network or page access, so it can be tested alone.
import { domainOf, isBambu, isDown, nameOf } from './model.js'

const UNITS = ['°C', '°F', 'K']
const toC = { '°C': v => v, '°F': v => (v - 32) / 1.8, K: v => v - 273.15 }, fromC = { '°C': v => v, '°F': v => v * 1.8 + 32, K: v => v + 273.15 }
const isTemp = s => {
  const domain = domainOf(s.entity_id), a = s.attributes
  if (domain === 'climate' || domain === 'water_heater') return isDown(s) || 'current_temperature' in a
  return domain === 'weather' || domain === 'sensor' && a.device_class !== 'temperature_delta' && (a.device_class === 'temperature' || UNITS.includes(a.unit_of_measurement))
}

// Weather, thermostats and humidifiers carry humidity as an attribute. A thermostat's own "humidity" is its target, so only the current one counts.
const DAMP = { weather: 'humidity', climate: 'current_humidity', humidifier: 'current_humidity' }
const isHumid = s => domainOf(s.entity_id) === 'sensor' ? s.attributes.device_class === 'humidity' : DAMP[domainOf(s.entity_id)] in s.attributes

export function readHumidity(state) {
  if (isDown(state)) return null
  const raw = domainOf(state.entity_id) === 'sensor' ? state.state : state.attributes[DAMP[domainOf(state.entity_id)]]
  const n = raw === null || raw === undefined || String(raw).trim() === '' ? NaN : Number(raw)
  return Number.isFinite(n) ? n : null
}
export const showHumidity = n => Math.round(n) + '%'

// The value in the unit Home Assistant is set to, because some devices report in another one.
export function readTemp(state, unit) {
  if (isDown(state)) return null
  const a = state.attributes, domain = domainOf(state.entity_id), sensor = domain === 'sensor'
  const raw = sensor ? state.state : domain === 'weather' ? a.temperature : a.current_temperature, from = sensor ? a.unit_of_measurement : a.temperature_unit || unit
  const n = raw === null || raw === undefined || String(raw).trim() === '' ? NaN : Number(raw), to = unit || from
  if (!Number.isFinite(n)) return null
  return { value: toC[from] && fromC[to] && from !== to ? fromC[to](toC[from](n)) : n, unit: toC[from] ? to : from || '', celsius: toC[from] ? toC[from](n) : n }
}
export const showTemp = r => r.value.toLocaleString(undefined, { maximumFractionDigits: 1 }) + r.unit

// A target of 0 °C is how a printer says its heater is off.
export const goalOf = (state, unit) => { const r = state && readTemp(state, unit); return r && r.celsius > 0.5 ? r : null }

const tidy = name => String(name || '').replace(/_(?=[A-Z]*\d)[0-9A-Z]{12,}(?=_|$)/i, '').replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim()
const short = name => name.replace(/\s*(temperature|humidity)$/i, '').trim()
const upper = s => s.charAt(0).toUpperCase() + s.slice(1)
const order = (a, b) => a.localeCompare(b, undefined, { numeric: true })

export function buildTemps(states, reg) {
  const entities = new Map(reg.entities.map(e => [e.entity_id, e])), devices = new Map(reg.devices.map(d => [d.id, d])), areas = new Map(reg.areas.map(a => [a.area_id, a]))
  const areaOf = (entry, device) => areas.get(entry?.area_id || device?.area_id || devices.get(device?.via_device_id)?.area_id)
  const rooms = new Map(), gear = new Map(), shown = Object.values(states).filter(s => !entities.get(s.entity_id)?.hidden_by), found = shown.filter(isTemp), ids = new Set(found.map(s => s.entity_id))
  // "Bed target temperature" is shown beside "Bed temperature", not as a reading.
  const actual = id => /(^|[._])target_/.test(id) ? id.replace(/target_/, '') : null
  // Humidity goes beside the temperature of the same name, or on its own when there is none.
  const add = (group, id, label, name, goal, damp) => {
    const same = damp && group.items.find(i => i.id === id || !i.humidity && !i.damp && i.label === label)
    if (same) same.humidity = id; else group.items.push({ id, goal, damp, label, humidity: null, name })
  }
  for (const [s, damp] of [...found.map(s => [s, false]), ...shown.filter(isHumid).map(s => [s, true])]) {
    const id = s.entity_id, entry = entities.get(id), device = devices.get(entry?.device_id), area = areaOf(entry, device), domain = domainOf(id)
    if (!damp && ids.has(actual(id))) continue
    const goal = !damp && [...ids].find(other => actual(other) === id) || null
    if (isBambu(device) || /enphase/i.test(device?.manufacturer || '') || entry?.platform === 'sleepiq' || entry?.entity_category || domain === 'water_heater' || goal) {
      const key = device?.id || id, own = device?.name_by_user || device?.name || '', full = nameOf(s)
      if (!gear.has(key)) gear.set(key, { id: key, name: tidy(own || short(full)), area: area?.name || '', items: [] })
      const label = tidy(own && full.startsWith(own) ? full.slice(own.length) : full)
      add(gear.get(key), id, short(label), damp ? upper(label) || 'Humidity' : upper(short(label)) || 'Temperature', goal, damp)
    } else {
      const outside = domain === 'weather' && !area, key = outside ? 'weather' : area?.area_id || ''
      if (!rooms.has(key)) rooms.set(key, { id: key, name: outside ? 'Outside' : area?.name || 'Not in a room', items: [] })
      add(rooms.get(key), id, short(nameOf(s)), domain === 'weather' ? 'Weather report' : damp ? (/humidity$/i.test(nameOf(s)) ? nameOf(s) : nameOf(s) + ' humidity') : short(nameOf(s)) || nameOf(s), null, damp)
    }
  }
  const last = r => r.id === '' ? 2 : r.id === 'weather' ? 1 : 0, sorted = list => { for (const g of list) g.items.sort((a, b) => order(a.name, b.name)); return list }
  return {
    rooms: sorted([...rooms.values()]).sort((a, b) => last(a) - last(b) || order(a.name, b.name)),
    gear: sorted([...gear.values()]).sort((a, b) => !a.area - !b.area || order(a.area, b.area) || order(a.name, b.name)),
  }
}

// Turns Enphase readings and Home Assistant's recorded history into solar power and energy. No network or page access.
import { cuts, finder, HOUR } from './periods.js'
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_')
const SCALE = { W: 0.001, kW: 1, MW: 1000, Wh: 0.001, kWh: 1, MWh: 1000, GWh: 1e6 }
export const kilo = state => {
  const n = state && !['unavailable', 'unknown', ''].includes(state.state) ? Number(state.state) * SCALE[state.attributes.unit_of_measurement] : NaN
  return Number.isFinite(n) ? n : null
}

const ENVOY = {
  made: 'current_power_production', used: 'current_power_consumption', net: 'current_net_power_consumption',
  today: 'energy_production_today', week: 'energy_production_last_seven_days',
  lifeMade: 'lifetime_energy_production', lifeUsed: 'lifetime_energy_consumption', lifeOut: 'lifetime_net_energy_production', lifeIn: 'lifetime_net_energy_consumption',
}

export function buildSolar(states, reg) {
  const devices = new Map(reg.devices.filter(d => /enphase/i.test(d.manufacturer || '')).map(d => [d.id, d])), byDevice = new Map(), envoy = {}
  for (const e of reg.entities) {
    const device = devices.get(e.device_id), s = states[e.entity_id]
    if (!device || !s || e.disabled_by) continue
    if (/^inverter$/i.test(device.model || '')) {
      if (s.attributes.device_class === 'power' && (!byDevice.has(device.id) || !e.original_name)) byDevice.set(device.id, e.entity_id)
    } else for (const [key, name] of Object.entries(ENVOY)) if (slug(e.original_name) === name || !e.original_name && e.entity_id.endsWith('_' + name)) envoy[key] = e.entity_id
  }
  const inverters = [...byDevice.values()].sort()
  return inverters.length ? { inverters, envoy } : null
}

export function solarNow(solar, states) {
  const values = solar.inverters.map(id => kilo(states[id])).filter(v => v !== null), at = k => kilo(states[solar.envoy[k]])
  const made = values.length ? values.reduce((a, b) => a + b, 0) : null, net = at('net'), life = at('lifeMade')
  const same = v => v !== null && life !== null && life > 0 && Math.abs(v - life) < Math.max(1, life * 0.001)
  const reported = at('made')
  return {
    made, reporting: values.length, count: solar.inverters.length, net,
    home: made === null || net === null ? null : Math.max(0, made + net),
    reported, used: at('used'), lifeMade: life, lifeUsed: at('lifeUsed'), lifeOut: at('lifeOut'), lifeIn: at('lifeIn'),
    // Some Envoys report the lifetime total as today's and this week's. Those are left out.
    today: same(at('today')) ? null : at('today'), week: same(at('week')) ? null : at('week'),
    low: made !== null && made > 0.5 && reported !== null && reported < made * 0.75 ? reported / made : null,
  }
}

// The live views. Longer times are picked by date.
export const RECENT = [{ id: '1h', name: '1 hour', hours: 1 }, { id: '6h', name: '6 hours', hours: 6 }, { id: '12h', name: '12 hours', hours: 12 }]
const ask = (start, end, period, ids) => ({ type: 'recorder/statistics_during_period', start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(), statistic_ids: ids, period, types: ['mean'], units: { power: 'kW' } })

// Home Assistant keeps 5-minute values for about 10 days and hourly ones for good.
export const recentRequest = (hours, inverters, now = new Date()) => ask(now - hours * HOUR, +now, '5minute', inverters)
export function energyRequests(span, inverters, now = new Date()) {
  const end = Math.min(span.end, +now), hour = Math.floor(now / HOUR) * HOUR
  if (span.start >= end) return {}
  // Daily averages keep a year small. Hours from one inverter show how much of each day was recorded.
  const past = span.by === 'year' ? { daily: ask(span.start, end, 'day', inverters), hours: ask(span.start, end, 'hour', inverters.slice(0, 1)) } : { hourly: ask(span.start, end, 'hour', inverters) }
  return { ...past, ...(end > hour ? { recent: ask(Math.max(span.start, hour - HOUR), end, '5minute', inverters) } : {}) }
}

const each = (data, use) => { for (const rows of Object.values(data || {})) for (const r of rows) if (typeof r.mean === 'number') use(r) }

export function powerLine(fine, live, now = new Date()) {
  const times = [...new Set(Object.values(fine).flatMap(rows => rows.map(r => r.start)))].sort((a, b) => a - b), series = Object.values(fine).map(rows => new Map(rows.map(r => [r.start, r.mean])))
  const last = series.map(() => null)
  const points = times.map(t => {
    series.forEach((s, i) => { if (typeof s.get(t) === 'number') last[i] = s.get(t) })
    return { t: t + 150000, v: Math.max(0, last.reduce((sum, v) => sum + (v || 0), 0)) }
  })
  if (live !== null && (!points.length || +now > points.at(-1).t)) points.push({ t: +now, v: Math.max(0, live) })
  return points
}

export const lineEnergy = points => points.slice(1).reduce((sum, p, i) => sum + (p.v + points[i].v) / 2 * (p.t - points[i].t) / HOUR, 0)

export function energyBars(by, span, data) {
  const bars = cuts(by, span).map(p => ({ ...p, v: null })), barAt = finder(bars)
  const add = (t, kwh) => { const b = barAt(t); if (b) b.v = (b.v || 0) + Math.max(0, kwh) }
  const day = t => new Date(t).toDateString()
  let first = Infinity, done = 0
  each(data.hourly, r => { add(r.start, r.mean); first = Math.min(first, r.start); done = Math.max(done, r.start + HOUR) })
  if (data.daily) {
    const hours = {}
    each(data.hours, r => { hours[day(r.start)] = (hours[day(r.start)] || 0) + 1; first = Math.min(first, r.start); done = Math.max(done, r.start + HOUR) })
    // The middle of the day is used so a browser in another time zone still picks the right date.
    each(data.daily, r => { const noon = r.start + 12 * HOUR; add(noon, r.mean * (hours[day(noon)] || 0)) })
  }
  each(data.recent, r => { if (r.start >= done) { add(r.start, r.mean / 12); first = Math.min(first, r.start) } })
  return { bars, first: Number.isFinite(first) ? first : null }
}

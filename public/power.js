// The smart plugs that feed the printers: who is on which plug, when it was on, and what it used. No network or page access.
import { domainOf, nameOf } from './model.js'
import { kilo } from './solar.js'
import { cuts, finder, HOUR } from './periods.js'

const names = (name, model) => !!model && new RegExp(`(^|[^a-z0-9])${model.replace(/[^a-z0-9]/gi, '.')}([^a-z0-9]|$)`, 'i').test(name)

// Every plug that can be switched and measures what it feeds.
export function listPlugs(states, reg) {
  const plugs = []
  for (const d of reg.devices) {
    if (/bambu/i.test(d.manufacturer || '')) continue
    const own = reg.entities.filter(e => e.device_id === d.id && states[e.entity_id] && !e.disabled_by), meter = kind => own.find(e => domainOf(e.entity_id) === 'sensor' && states[e.entity_id].attributes.device_class === kind && !/return/i.test(e.entity_id + (e.original_name || '')))?.entity_id
    const power = meter('power'), energy = meter('energy')
    if (!power && !energy) continue
    for (const e of own) if (domainOf(e.entity_id) === 'switch' && !e.entity_category && !e.hidden_by) plugs.push({ id: e.entity_id, device: d.id, power, energy, name: nameOf(states[e.entity_id]), label: `${nameOf(states[e.entity_id])} ${d.name_by_user || d.name || ''}` })
  }
  return plugs.sort((a, b) => a.name.localeCompare(b.name))
}

// A printer's plug is the one chosen in the Settings tab, or else a plug with the printer's model in its name. Two printers of one model don't get the same plug that way, because only a person knows which is which.
export function plugFor(printer, plugs, printers, chosen = {}) {
  if (chosen[printer.id] !== undefined) return plugs.find(x => x.id === chosen[printer.id]) || null
  const twins = printers.filter(p => p.model === printer.model && chosen[p.id] === undefined), taken = printers.filter(p => p.model === printer.model).map(p => chosen[p.id])
  const fits = plugs.filter(x => names(x.label, printer.model) && !taken.includes(x.id)), own = x => twins.find(p => p.name !== p.model && names(x.label, p.name))
  const mine = fits.find(x => own(x) === printer)
  if (mine) return mine
  const rest = twins.filter(p => !fits.some(x => own(x) === p))
  return fits.filter(x => !own(x))[rest.indexOf(printer)] || null
}

export function buildStations(states, reg, printers, chosen = {}) {
  const plugs = listPlugs(states, reg), stations = []
  for (const p of printers) {
    const plug = plugFor(p, plugs, printers, chosen), shared = plug && stations.find(s => s.plug?.id === plug.id)
    if (shared) shared.printers.push(p)
    else stations.push({ plug, printers: [p] })
  }
  // One printer to a plug goes on the left, shared plugs on the right, printers without a plug after them.
  return stations.sort((a, b) => !a.plug - !b.plug || a.printers.length - b.printers.length || a.printers[0].name.localeCompare(b.printers[0].name))
}

export const KEPT_DAYS = 10

// Always hour by hour: Home Assistant's own day totals follow its time zone, which may not be the phone's. The hour still running comes by 5 minutes.
export function useRequests(id, range, now = new Date()) {
  const ask = (start, end, length) => ({ type: 'recorder/statistics_during_period', start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(), statistic_ids: [id], period: length, types: ['change'], units: { energy: 'kWh' } })
  const end = Math.min(range.end, +now), hour = Math.floor(now / HOUR) * HOUR
  if (range.start >= end) return {}
  return { hourly: ask(range.start, end, 'hour'), ...(end > hour ? { recent: ask(Math.max(range.start, hour - HOUR), end, '5minute') } : {}) }
}

export function useBars(by, id, range, data) {
  const bars = cuts(by, range).map(p => ({ ...p, v: null }))
  const barAt = finder(bars)
  let first = null, done = 0
  const add = (rows, length, from = 0) => { for (const r of rows?.[id] || []) if (typeof r.change === 'number' && r.start >= from) { const b = barAt(r.start); if (b) { b.v = (b.v || 0) + Math.max(0, r.change); first = Math.min(first ?? r.start, r.start) } done = Math.max(done, r.start + length) } }
  add(data.hourly, HOUR); add(data.recent, 300000, done)
  return { bars, first }
}

export const switchRequest = (id, now = new Date()) => ({ type: 'history/history_during_period', start_time: new Date(+now - KEPT_DAYS * 24 * HOUR).toISOString(), end_time: now.toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true })

// On and off stretches, newest first. Short dropouts, such as a Home Assistant restart, don't split a stretch.
export function stretches(rows, now = new Date()) {
  const list = []
  const raw = (rows || []).map(r => ({ state: r.s === 'on' || r.s === 'off' ? r.s : 'unknown', start: (r.lc ?? r.lu) * 1000 })).sort((a, b) => a.start - b.start)
  raw.forEach((r, i) => {
    const end = raw[i + 1]?.start ?? +now, last = list.at(-1)
    if (r.state === 'unknown' && end - r.start < 600000 && last) { last.end = end; return }
    if (last?.state === r.state) last.end = end
    else list.push({ state: r.state, start: r.start, end })
  })
  if (list.length && list[0].state === 'unknown' && list.length > 1) list.shift()
  // The first stretch began before the records do.
  return list.map((s, i) => ({ ...s, open: i === 0, now: i === list.length - 1 })).reverse()
}

export const onTime = (list, from, to) => list.reduce((sum, s) => sum + (s.state === 'on' ? Math.max(0, Math.min(s.end, to) - Math.max(s.start, from)) : 0), 0)
export const watts = state => { const v = kilo(state); return v === null ? null : v * 1000 }

// Every adapter's draw added together. An adapter that isn't answering is left out and counted.
export function drawNow(stations, states) {
  const each = stations.filter(s => s.plug?.power).map(s => ({ station: s, w: watts(states[s.plug.power]) })), known = each.filter(x => x.w !== null)
  return { each, total: known.length ? known.reduce((sum, x) => sum + x.w, 0) : null, missing: each.length - known.length }
}

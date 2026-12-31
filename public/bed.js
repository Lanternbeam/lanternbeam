// Sorts a Sleep Number bed's readings and controls by sleeper and by side, and past nights by day. No network or page access.
import { cuts } from './periods.js'
const domainOf = id => id.slice(0, id.indexOf('.'))
const PERSON = {
  'Is In Bed': 'inBed', SleepNumber: 'number', Firmness: 'firmness', 'Favorite Firmness': 'favorite', 'Responsive Air': 'air', Pressure: 'pressure',
  'Sleep Score': 'score', 'Sleep Duration': 'slept', Bedtime: 'bedtime', 'Wake Time': 'wake', 'Restful Sleep': 'restful', 'Restless Sleep': 'restless',
  'Time Out of Bed': 'out', 'Time to Fall Asleep': 'falling', 'Heart Rate Average': 'heart', 'Respiratory Rate Average': 'breaths', 'Heart Rate Variability': 'variability',
}
const BASE = { 'Head Position': 'head', 'Foot Position': 'foot' }
const ends = Object.entries(PERSON).sort((a, b) => b[0].length - a[0].length)

// Home Assistant doesn't say who sleeps where, so sleepers and sides are only put together once that is chosen in the Settings tab.
const ORDER = ['Left', 'Right']
export const twoSides = bed => bed.people.length === 2 && bed.sides.length === 2 && ORDER.every(n => bed.sides.some(s => s.name === n))
function pairUp(bed, right) {
  const onRight = twoSides(bed) && bed.people.find(p => p.name === right)
  if (onRight) bed.people = [bed.people.find(p => p !== onRight), onRight]
  else return bed.sides.forEach(s => { s.title = s.name ? `${s.name} side` : 'Bed base' })
  bed.sides = ORDER.map((n, i) => { const s = bed.sides.find(x => x.name === n); return { ...s, title: `${bed.people[i].name}’s side (${n})` } })
  bed.paired = true
}

export function buildBeds(states, reg, right = {}) {
  const beds = []
  for (const device of reg.devices) {
    const own = reg.entities.filter(e => e.device_id === device.id && e.platform === 'sleepiq' && states[e.entity_id] && !e.disabled_by && !e.hidden_by)
    if (!own.length) continue
    const bed = { id: device.id, name: device.name_by_user || device.name, people: [], sides: [], rest: [], paired: false }, person = n => bed.people.find(p => p.name === n) || bed.people[bed.people.push({ name: n, parts: {} }) - 1], side = n => bed.sides.find(s => s.name === n) || bed.sides[bed.sides.push({ name: n, parts: {} }) - 1]
    const start = `SleepNumber ${device.name} `
    for (const e of own) {
      const full = e.original_name || '', rest = full.startsWith(start) ? full.slice(start.length).trim() : full
      const base = /^(?:(Left|Right) )?(Head Position|Foot Position)$/.exec(rest), preset = /^Foundation Preset(?: (Left|Right))?$/.exec(rest)
      if (base) side(base[1] || '').parts[BASE[base[2]]] = e.entity_id
      else if (preset) side(preset[1] || '').parts.preset = e.entity_id
      else {
        const hit = ends.find(([end]) => rest.endsWith(' ' + end))
        if (hit) person(rest.slice(0, -hit[0].length - 1)).parts[hit[1]] = e.entity_id
        else bed.rest.push({ id: e.entity_id, name: /^Light \d+$/.test(rest) ? 'Under-bed light' : rest === 'Pause Mode' ? 'Privacy mode' : rest || states[e.entity_id].attributes.friendly_name })
      }
    }
    bed.people.sort((a, b) => a.name.localeCompare(b.name)); bed.sides.sort((a, b) => a.name.localeCompare(b.name))
    bed.rest = bed.rest.filter(r => ['light', 'switch', 'button', 'select', 'number'].includes(domainOf(r.id)))
    pairUp(bed, right[device.id]); beds.push(bed)
  }
  return beds
}

// Past nights. The bed's readings are about the sleep that ended on that day. They go blank after midnight and return in the morning,
// so a day's last reading is its own, except in the first hours, which can still hold the day before.
const NIGHT = ['slept', 'score', 'restful', 'restless', 'out', 'falling', 'heart', 'breaths', 'variability', 'number'], TIMES = ['bedtime', 'wake'], SETTLED = 2
const midnight = t => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate()) }
const settled = t => new Date(t).getHours() >= SETTLED
const known = v => v !== undefined && v !== null && !['', 'unknown', 'unavailable'].includes(v)
const idsOf = (people, keys) => people.flatMap(p => keys.map(k => p.parts[k]).filter(Boolean))

// Numbers are kept for good as hourly averages. Bedtime and wake time are only in the recent history, about 10 days.
export function nightRequests(people, span, now = new Date()) {
  const end = Math.min(span.end, +now), numbers = idsOf(people, NIGHT), times = idsOf(people, TIMES), asks = {}
  if (span.start >= end) return asks
  const start_time = new Date(span.start).toISOString(), end_time = new Date(end).toISOString()
  if (numbers.length) asks.hourly = { type: 'recorder/statistics_during_period', start_time, end_time, statistic_ids: numbers, period: 'hour', types: ['mean'] }
  if (times.length) asks.times = { type: 'history/history_during_period', start_time, end_time, entity_ids: times, minimal_response: true, no_attributes: true }
  return asks
}

// One entry for each day of the span: the raw readings by name, or none. Today comes from the live values.
export function nightsOf(person, span, got, states, now = new Date()) {
  return cuts('day', span).map(({ start, end }) => {
    const night = {}, today = +now >= start && +now < end, inDay = t => t >= start && t < end && settled(t)
    for (const k of NIGHT) for (const r of got.hourly?.[person.parts[k]] || []) if (inDay(r.start) && typeof r.mean === 'number') night[k] = r.mean
    for (const k of TIMES) for (const r of got.times?.[person.parts[k]] || []) if (inDay((r.lc ?? r.lu) * 1000) && known(r.s)) night[k] = r.s
    const live = k => states[person.parts[k]]?.state
    if (today && (known(live('wake')) ? midnight(live('wake')) === start : settled(now))) for (const k of [...NIGHT, ...TIMES]) if (known(live(k))) night[k] = TIMES.includes(k) ? live(k) : Number(live(k))
    // A wake time from another day means these readings were left over.
    const stale = night.wake && midnight(night.wake) !== start
    return { start, end, by: 'day', night: stale || night.slept === undefined ? night.number === undefined ? null : { number: night.number } : night }
  })
}

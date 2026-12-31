// Days, weeks, months and years: which one is looked at, and how it is broken down. No network or page access.
export const HOUR = 3600000
// How long a period is totalled, and how it is broken down.
export const RANGES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']]
export const PARTS = [['hour', 'Hourly'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']]
export const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const ORDER = ['hour', 'day', 'week', 'month', 'year']
export const finer = (a, b) => ORDER.indexOf(a) < ORDER.indexOf(b)

// The whole day, week, month or year that holds a moment. Weeks start on Sunday.
export function period(by, t) {
  const d = midnight(new Date(t)), y = d.getFullYear(), mo = d.getMonth(), n = d.getDate(), sunday = n - d.getDay()
  const [start, end] = by === 'day' ? [d, new Date(y, mo, n + 1)] : by === 'week' ? [new Date(y, mo, sunday), new Date(y, mo, sunday + 7)] : by === 'month' ? [new Date(y, mo, 1), new Date(y, mo + 1, 1)] : [new Date(y, 0, 1), new Date(y + 1, 0, 1)]
  return { by, start: +start, end: +end }
}
const clip = (p, to) => ({ ...p, start: Math.max(p.start, to.start), end: Math.min(p.end, to.end) })

// A look is the picked date, the length to total and the breakdown. A breakdown as long as the length, such as daily for one day,
// shows the next longer period around the date, so the day can be seen beside its neighbors.
export const shownRange = look => finer(look.by, look.range) ? look.range : ORDER[ORDER.indexOf(look.by) + 1]
// A long record is one that is too big to fetch hour by hour for a year, such as every solar panel's.
export const setRange = (look, range, long) => fit(look, range, long && range === 'year' ? 'day' : null)
export const setPart = (look, by, long) => ({ ...look, by, range: long && by === 'hour' && look.range === 'year' ? 'month' : look.range })
function fit(look, range, least) {
  const usual = { day: 'hour', week: 'day', month: 'day', year: 'month' }[range]
  return { ...look, range, by: finer(look.by, range) && !(least && finer(look.by, least)) ? look.by : usual }
}
export const pickPart = (look, p) => setRange({ ...look, date: p.start, by: p.by === 'month' ? 'day' : ORDER[ORDER.indexOf(p.by) - 1] }, p.by)
// The period before or after the one shown. The running period keeps today as its date.
export function step(look, back, now = Date.now()) {
  const by = shownRange(look), p = period(by, look.date), to = period(by, back ? p.start - 1 : p.end)
  return { ...look, range: by, date: now >= to.start && now < to.end ? now : to.start }
}

// The bars of a range. A week that crosses the edge of a picked month is cut there, so the bars add up to the month.
export function cuts(by, range) {
  const list = []
  for (let t = range.start; t < range.end;) { const p = by === 'hour' ? { by, start: t, end: t + HOUR } : clip(period(by, t), range); list.push(p); t = p.end }
  return list
}

// Finds the bar that holds a moment. Quick when moments come in order.
export function finder(bars) {
  let at = 0
  return t => { if (at && t < bars[at].start) at = 0; while (at < bars.length - 1 && t >= bars[at].end) at++; return bars[at] && t >= bars[at].start && t < bars[at].end ? bars[at] : null }
}

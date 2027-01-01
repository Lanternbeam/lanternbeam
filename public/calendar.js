// The calendar: which calendars are shown, and what is on which day. No network or page access, so it can be tested alone.
// The calendars themselves are in Home Assistant, which also keeps the sign-in to Apple or Google. This page only reads them.
import { domainOf, nameOf } from './model.js'
import { midnight, period } from './periods.js'

// on: show the calendar at all. show: the calendars to show. today: also on the dashboard. guests: view only people see it too.
export const OFF = { on: false, show: [], today: true, guests: false }
export const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]
export const COLORS = 6

// Where a calendar comes from, by the integration that made it.
const FROM = { caldav: 'Apple or other CalDAV', google: 'Google', remote_calendar: 'Google or calendar link', local_calendar: 'Kept in Home Assistant', holiday: 'Public holidays' }
export function listCalendars(states, reg) {
  const entries = new Map(reg.entities.map(e => [e.entity_id, e]))
  return Object.keys(states).filter(id => domainOf(id) === 'calendar' && !entries.get(id)?.hidden_by && !entries.get(id)?.disabled_by)
    .map(id => ({ id, name: nameOf(states[id]), from: FROM[entries.get(id)?.platform] || 'In Home Assistant', slow: entries.get(id)?.platform === 'remote_calendar' })).sort((a, b) => a.name.localeCompare(b.name))
}
// The chosen calendars that are there, each with a color that stays the same while others are switched on or off after it.
export const chosen = (kept, states, reg) => { const all = listCalendars(states, reg); return (kept?.show || []).map((id, i) => ({ ...all.find(c => c.id === id), color: i % COLORS })).filter(c => c.id) }
// Someone may open the calendar once it is turned on. View only people also need it to be turned on for them.
export const mayOpen = (kept, viewOnly) => !!kept?.on && (!viewOnly || kept.guests === true)
export const flipped = (kept, id) => ({ ...kept, show: kept.show.includes(id) ? kept.show.filter(x => x !== id) : [...kept.show, id] })

// The chosen calendars that someone switched off on the Calendar tab. Each browser keeps its own, so nobody changes what others see.
export const HIDDEN = 'calendar-hidden'
export function readHidden(store) {
  try { const list = JSON.parse(store.getItem(HIDDEN)); return Array.isArray(list) ? list.filter(id => typeof id === 'string').slice(-30) : [] } catch { return [] }
}
export const withHidden = (list, id, off) => [...list.filter(x => x !== id), ...off ? [id] : []].slice(-30)

// What a view covers. A month is shown in whole weeks.
export function spanOf(view, date) {
  const p = period(view, date)
  return view === 'month' ? { start: period('week', p.start).start, end: period('week', p.end - 1).end } : { start: p.start, end: p.end }
}
export const nextDay = t => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) }
export function daysOf(span) { const days = []; for (let t = span.start; t < span.end; t = nextDay(t)) days.push(t); return days }
export const today = (now = Date.now()) => +midnight(new Date(now))
// One step back or on. A month keeps the day of the month where it can.
export function move(view, date, by) {
  const d = new Date(date), y = d.getFullYear(), mo = d.getMonth(), n = d.getDate()
  return view === 'month' ? inMonth(y, mo + by, n) : +new Date(y, mo, n + by * (view === 'week' ? 7 : 1))
}
export const inMonth = (y, mo, n) => +new Date(y, mo, Math.min(n, new Date(y, mo + 1, 0).getDate()))

// A day without a time is that day where the page is open, not midnight in London.
const DAY = /^(\d{4})-(\d\d)-(\d\d)$/
const moment = v => { const d = DAY.exec(v || ''); return d ? +new Date(+d[1], d[2] - 1, +d[3]) : Date.parse(v) }
// Some calendars write their notes as a web page. Only the words are kept.
const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': '\'', nbsp: ' ' }
export const plain = v => typeof v === 'string' ? v.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n').replace(/<\/?[a-z][^<>]*>/gi, '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => SIGNS[k]).replace(/\n{3,}/g, '\n\n').trim() : ''

export function readEvents(list, calendar) {
  return (Array.isArray(list) ? list : []).flatMap(e => {
    const start = moment(e?.start), until = moment(e?.end), whole = DAY.test(e?.start || '')
    if (!Number.isFinite(start)) return []
    const end = Number.isFinite(until) && until > start ? until : whole ? nextDay(start) : start
    return [{ title: plain(e.summary) || 'No title', start, end, whole, place: plain(e.location), notes: plain(e.description), calendar }]
  })
}
// Whole days first, then by time.
const order = (a, b) => b.whole - a.whole || a.start - b.start || b.end - a.end || a.title.localeCompare(b.title)
export function onDay(events, day) {
  const end = nextDay(day)
  return events.filter(e => e.start < end && (e.end > day || e.start === e.end && e.start >= day)).sort(order)
}
// An event that fills this whole day stands above the hours, also when it only passes through.
export const fillsDay = (e, day) => e.whole || e.start <= day && e.end >= nextDay(day)

// Where the events of one day stand beside each other, in minutes by the clock, so a day when the clocks change still lines up. A short one gets room for its name.
export const LEAST = 30
export function lanes(events, day) {
  const end = nextDay(day), at = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes() }
  const list = onDay(events, day).filter(e => !fillsDay(e, day)).map(e => { const from = Math.min(e.start <= day ? 0 : at(e.start), 1440 - LEAST); return { event: e, from, to: Math.min(1440, Math.max(from + LEAST, e.end >= end ? 1440 : at(e.end))) } }).sort((a, b) => a.from - b.from || b.to - a.to)
  let group = [], until = 0
  const close = () => { const of = Math.max(0, ...group.map(x => x.lane + 1)); for (const x of group) x.of = of; group = [] }
  for (const x of list) {
    if (group.length && x.from >= until) { close(); until = 0 }
    const busy = new Set(group.filter(g => g.to > x.from).map(g => g.lane)); x.lane = 0; while (busy.has(x.lane)) x.lane++
    group.push(x); until = Math.max(until, x.to)
  }
  close(); return list
}

const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), date = (t, more) => new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...more })
// When it is, as seen from one day.
export function timeOn(e, day) {
  if (fillsDay(e, day)) return 'All day'
  if (e.start < day) return `Until ${clock(e.end)}`
  return clock(e.start)
}
export function timeWords(e) {
  const last = e.whole ? +new Date(new Date(e.end).getFullYear(), new Date(e.end).getMonth(), new Date(e.end).getDate() - 1) : e.end, same = today(e.start) === today(last)
  if (e.whole) return same ? `${date(e.start)}, all day` : `${date(e.start)} to ${date(last)}`
  return same ? `${date(e.start)}, ${clock(e.start)}${e.end > e.start ? ` to ${clock(e.end)}` : ''}` : `${date(e.start)}, ${clock(e.start)} to ${date(e.end)}, ${clock(e.end)}`
}
export function titleOf(view, t) {
  if (view === 'day') return date(t, { weekday: 'long', month: 'long', year: 'numeric' })
  if (view === 'month') return date(t, { weekday: undefined, day: undefined, month: 'long', year: 'numeric' })
  const s = spanOf('week', t), last = s.end - 1; return `${date(s.start, { weekday: undefined })} to ${date(last, { weekday: undefined, year: 'numeric' })}`
}
export const many = n => n === 1 ? '1 event' : n ? `${n} events` : 'No events'

// What someone fills in to connect. Gives { problem } in plain words, or what the site sends on to Home Assistant.
// Only a password that Apple made for one app is taken, so nobody gives away the one of their whole account.
export function appleFields({ username, password }) {
  const name = String(username || '').trim(), code = String(password || '').toLowerCase().replace(/[\s-]/g, '')
  if (!/^\S+@\S+\.\S+$/.test(name)) return { problem: 'Enter the email address of your Apple Account.' }
  if (!/^[a-z]{16}$/.test(code)) return { problem: 'That is not an app-specific password. Apple makes one with 16 letters, like abcd-efgh-ijkl-mnop. Don’t use your normal Apple password here.' }
  return { kind: 'apple', username: name, password: code.match(/.{4}/g).join('-') }
}
export function googleFields({ name, url }) {
  const called = String(name || '').trim(), address = String(url || '').trim().replace(/^webcal:/i, 'https:')
  if (!called) return { problem: 'Give this calendar a name.' }
  if (!isGoogle(address)) return { problem: 'That is not the secret address. It starts with https://calendar.google.com/calendar/ical/ and ends with .ics.' }
  return { kind: 'google', name: called.slice(0, 40), url: address }
}
// Any calendar that is published at an address, such as holidays or a team. Home Assistant reads it, over a secure connection only.
export function linkFields({ name, url }) {
  const called = String(name || '').trim(), address = String(url || '').trim().replace(/^(webcals?|http):/i, 'https:')
  if (!called) return { problem: 'Give this calendar a name.' }
  if (!isLink(address)) return { problem: 'That is not a calendar link. It starts with webcal:// or https://. Copy the whole link from “Subscribe” or “iCal” on the calendar’s page.' }
  return { kind: 'link', name: called.slice(0, 40), url: address }
}
function isLink(v) {
  try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && v.length <= 1000 } catch { return false }
}
export function isGoogle(v) {
  try { const u = new URL(v); return u.origin === 'https://calendar.google.com' && !u.username && !u.password && /^\/calendar\/ical\/[^/]+\/(private-[^/]+|public)\/(basic|full)\.ics$/.test(u.pathname) && v.length <= 500 } catch { return false }
}

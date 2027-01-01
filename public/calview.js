// Draws the calendar for every look: its page, today's events for the dashboard, and its part of Settings. What things mean is worked out in calendar.js.
// `ui` is what a page lends: el, btn (its class for buttons), flip (a switch), conn, auth, states, reg, viewOnly, admin, notice, onPaint, build and open.
import { calendarPost } from '/auth.js'
import * as c from './calendar.js'
import { fold, many } from './folds.js'
import { isDown } from './model.js'

// The choices: undefined until they are loaded. A failed load keeps them from being saved over.
let kept, failed = false, saving = false
export async function loadCalendar(auth) { if (saving) return; try { kept = (await calendarPost(auth, 'read')).calendar || c.OFF; failed = false } catch { failed = true } }
export const calendarHere = viewOnly => c.mayOpen(kept, viewOnly)
export const todayHere = viewOnly => c.mayOpen(kept, viewOnly) && kept.today
// One change after another is saved in order, the newest last.
async function save(ui, change) {
  if (failed || !kept) return ui.notice('The calendar choices could not be loaded, so nothing was changed. Refresh the page to try again.')
  kept = { ...kept, ...change }; ui.build()
  if (saving) return
  saving = true; let wrong = false
  try { let sent; do { sent = kept; await calendarPost(ui.auth(), 'save', { calendar: sent }) } while (sent !== kept) } catch { wrong = true }
  saving = false; if (wrong) { await loadCalendar(ui.auth()); ui.build(); ui.notice('That was not saved. Try again.') }
}

// ---- Reading ----
// One open question to Home Assistant for each calendar and span. It answers again when something changes. A few that are no longer on screen stay, so going back is quick.
const feeds = new Map(), watchers = new Set(), MOST = 12
function feed(ui, id, span) {
  const key = `${id}|${span.start}|${span.end}`; if (feeds.has(key)) { const f = feeds.get(key); feeds.delete(key); feeds.set(key, f); return f }
  const f = { list: null, failed: false, stop: null }, start = new Date(span.start).toISOString(), end = new Date(span.end).toISOString(), conn = ui.conn()
  const got = list => { f.failed = !Array.isArray(list); if (!f.failed) f.list = list; tell() }
  feeds.set(key, f)
  f.stop = conn.subscribeMessage(m => got(m.events), { type: 'calendar/event/subscribe', entity_id: id, start, end })
    // Older versions of Home Assistant only answer once.
    .catch(e => { if (e?.code !== 'unknown_command') throw e; return conn.sendMessagePromise({ type: 'call_service', domain: 'calendar', service: 'get_events', target: { entity_id: id }, service_data: { start_date_time: start, end_date_time: end }, return_response: true }).then(r => { got(r.response?.[id]?.events); f.once = Date.now() }) })
    .catch(() => { feeds.delete(key); f.failed = true; tell() })
  return f
}
let telling = false
function tell() { if (telling) return; telling = true; requestAnimationFrame(() => { telling = false; for (const w of watchers) if (w.node.isConnected) w.paint() }) }
function sweep() {
  for (const w of watchers) if (!w.node.isConnected) watchers.delete(w)
  const used = new Set([...watchers].flatMap(w => w.feeds.map(([, f]) => f)))
  for (const [key, f] of feeds) { if (feeds.size <= MOST && !(f.once && Date.now() - f.once > 300000)) continue; if (!used.has(f)) { feeds.delete(key); f.stop?.then(stop => stop?.(), () => {}) } }
}
// The calendars switched off on the page itself. Kept here too, because a browser may refuse to store anything.
let hidden = null
const isHidden = id => (hidden ??= c.readHidden(globalThis.localStorage)).includes(id)
function hide(id, off) { hidden = c.withHidden(hidden, id, off); try { localStorage.setItem(c.HIDDEN, JSON.stringify(hidden)) } catch { /* it still works until the page is closed */ } tell() }
// Calls paint with the events of a span, now and after each change, for as long as the node is on the page. The page leaves out what is switched off there, today's events on the dashboard don't.
function watch(ui, node, span, paint, all = false) {
  const list = c.chosen(kept, ui.states(), ui.reg()), w = { node, feeds: list.map(cal => [cal, feed(ui, cal.id, span)]) }
  w.paint = () => { const on = all ? w.feeds : w.feeds.filter(([cal]) => !isHidden(cal.id)); paint({
    events: on.flatMap(([cal, f]) => c.readEvents(f.list, cal)), waiting: on.some(([, f]) => !f.list && !f.failed), none: !list.length, empty: !list.length ? 'No calendar is chosen yet.' : on.length ? '' : 'Every calendar is switched off here.',
    trouble: [...on.filter(([cal, f]) => f.failed || isDown(ui.states()[cal.id])).map(([cal]) => cal.name), ...kept.show.length > list.length ? ['A calendar that is no longer in Home Assistant'] : []],
  }) }
  watchers.add(w); w.paint(); setTimeout(sweep, 1000); freshen(ui, list)
}
// Home Assistant reads a calendar that came as an address once a day. While someone looks, it is asked every 15 minutes.
let asked = 0
function freshen(ui, list) {
  const ids = list.filter(x => x.slow).map(x => x.id)
  if (!ids.length || ui.viewOnly() || Date.now() - asked < 900000) return
  asked = Date.now(); ui.conn().sendMessagePromise({ type: 'call_service', domain: 'homeassistant', service: 'update_entity', service_data: { entity_id: ids } }).catch(() => {})
}
const note = ({ waiting, trouble }) => trouble.length ? `Not up to date: ${trouble.join(', ')}.` : waiting ? 'Loading' : ''

// ---- One event ----
let box
function details(el, btn, e) {
  box ||= document.body.appendChild(document.createElement('dialog')); box.className = 'cal-event'; box.setAttribute('aria-label', 'Event')
  box.replaceChildren(el('h2', { textContent: e.title }), el('p', { textContent: c.timeWords(e) }), ...[e.place && el('p', { textContent: e.place }), e.notes && el('p', { className: 'cal-notes', textContent: e.notes }), el('p', { className: 'cal-soft', textContent: e.calendar.name })].filter(Boolean), el('div', { className: 'choices' }, el('button', { type: 'button', className: btn, textContent: 'Close', onclick: () => box.close() })))
  box.onclick = x => { if (x.target === box) box.close() }; box.showModal()
}
const past = e => e.end <= Date.now() && !(e.start === e.end && e.start > Date.now())
function eventButton(ui, e, day) {
  const b = ui.el('button', { type: 'button', className: `cal-one c${e.calendar.color}${past(e) ? ' past' : ''}`, 'aria-label': `${e.title}, ${c.timeWords(e)}`, onclick: () => details(ui.el, ui.btn, e) }, ui.el('time', { textContent: c.timeOn(e, day) }), ui.el('span', { textContent: e.title }))
  return b
}

// ---- The page ----
const look = { view: 'day', date: c.today(), now: c.today() }
export function showToday() { Object.assign(look, { view: 'day', date: c.today(), now: c.today() }) }
const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 1).toLocaleDateString([], { month: 'long' }))

export function calendarPage(ui) {
  const { el, btn } = ui, body = el('div', { className: 'cal-body' }), head = el('div', { className: 'cal-head' }), said = el('p', { className: 'cal-soft cal-note', role: 'status' }), which = el('div', { className: 'cal-which', role: 'group', 'aria-label': 'Calendars shown here' }), page = el('div', { className: 'cal' }, head, which, said, body)
  const go = (to, focus) => { Object.assign(look, to); draw(); if (focus) page.querySelector(focus)?.focus() }
  const openDay = t => { go({ view: 'day', date: t }, '.cal-title'); page.scrollIntoView({ block: 'nearest' }) }
  const button = (label, words, press) => el('button', { type: 'button', className: btn, 'aria-label': words, textContent: label, onclick: press })

  function controls() {
    const { view, date } = look, d = new Date(date), word = { day: 'day', week: 'week', month: 'month' }[view], picks = []
    if (view === 'month') {
      const y = d.getFullYear(), now = new Date().getFullYear(), from = Math.min(y, now) - 5, years = Array.from({ length: Math.max(y, now) + 6 - from }, (_, i) => from + i)
      const mo = el('select', { 'aria-label': 'Month', onchange: () => go({ date: c.inMonth(y, +mo.value, d.getDate()) }, '[aria-label=Month]') }, ...MONTHS.map((name, i) => el('option', { value: String(i), textContent: name }))), yr = el('select', { 'aria-label': 'Year', onchange: () => go({ date: c.inMonth(+yr.value, d.getMonth(), d.getDate()) }, '[aria-label=Year]') }, ...years.map(n => el('option', { value: String(n), textContent: String(n) })))
      mo.value = String(d.getMonth()); yr.value = String(y); picks.push(mo, yr)
    } else picks.push(el('input', { type: 'date', 'aria-label': 'Go to a day', value: iso(date), onchange: e => { const [y, mo, n] = e.target.value.split('-').map(Number); if (y > 1900) go({ date: +new Date(y, mo - 1, n) }, '[type=date]') } }))
    head.replaceChildren(
      el('div', { className: 'seg', role: 'group', 'aria-label': 'View' }, ...c.VIEWS.map(([id, name]) => el('button', { type: 'button', textContent: name, 'aria-pressed': String(id === view), onclick: () => go({ view: id }, '.seg [aria-pressed=true]') }))),
      el('div', { className: 'cal-picks' }, ...picks, button('Today', 'Go to today', () => go({ date: c.today() }, '[aria-label="Go to today"]'))),
      el('div', { className: 'cal-steps' }, button('‹', `Previous ${word}`, () => go({ date: c.move(view, date, -1) }, `[aria-label="Previous ${word}"]`)), el('h2', { className: 'cal-title', tabIndex: -1, 'aria-live': 'polite', textContent: c.titleOf(view, date) }), button('›', `Next ${word}`, () => go({ date: c.move(view, date, 1) }, `[aria-label="Next ${word}"]`))))
  }

  // A switch for each calendar that Settings offers, in its color. It changes only what this browser shows.
  function switches() {
    which.replaceChildren(...c.chosen(kept, ui.states(), ui.reg()).map(cal => { const b = el('button', { type: 'button', className: `cal-pick c${cal.color}`, title: cal.name, 'aria-pressed': String(!isHidden(cal.id)), onclick: () => { const off = !isHidden(cal.id); b.setAttribute('aria-pressed', String(!off)); hide(cal.id, off) } }, el('i', { 'aria-hidden': 'true' }), el('span', { textContent: cal.name })); return b }))
  }

  // The hours of one day, all 24 of them, starting at the first that matters.
  function dayView() {
    const day = look.date, whole = el('div', { className: 'cal-whole' }), grid = el('div', { className: 'cal-hours' }), scroll = el('div', { className: 'cal-scroll', tabIndex: 0, role: 'group', 'aria-label': 'Hours of the day' }, grid), line = el('i', { className: 'cal-now' }), count = el('p', { className: 'cal-soft' }), marks = Array.from({ length: 24 }, (_, h) => el('span', { className: 'cal-hour', textContent: new Date(2024, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' }) }))
    let moved = false; scroll.addEventListener('scroll', () => { if (!setting) moved = true }); let setting = false
    const place = (n, from, to) => { n.style.top = `${from / 14.4}%`; if (to !== undefined) n.style.height = `${(to - from) / 14.4}%` }
    marks.forEach((n, h) => place(n, h * 60))
    const mark = () => { const d = new Date(); line.hidden = c.today() !== day; place(line, d.getHours() * 60 + d.getMinutes()) }
    mark(); ui.onPaint(mark); body.replaceChildren(count, whole, scroll)
    watch(ui, scroll, { start: day, end: c.nextDay(day) }, got => {
      const list = c.onDay(got.events, day), timed = c.lanes(got.events, day)
      said.textContent = note(got); count.textContent = got.waiting && !list.length ? '' : got.empty ? got.empty : list.length ? c.many(list.length) : 'Nothing on this day.'
      whole.replaceChildren(...list.filter(e => c.fillsDay(e, day)).map(e => eventButton(ui, e, day)))
      grid.replaceChildren(...marks, ...timed.map(x => { const b = eventButton(ui, x.event, day); b.classList.toggle('short', x.to - x.from < 50); place(b, x.from, x.to); b.style.setProperty('--lane', x.lane); b.style.setProperty('--of', x.of); return b }), line)
      if (!moved) { const first = Math.min(timed[0]?.from ?? 480, 480, c.today() === day ? new Date().getHours() * 60 : 480); setting = true; scroll.scrollTop = Math.max(0, first - 30) / 1440 * grid.offsetHeight; setTimeout(() => { setting = false }, 100) }
    })
  }
  function weekView() {
    const span = c.spanOf('week', look.date), cols = c.daysOf(span).map(day => { const list = el('div', { className: 'cal-list' }); return { day, list, node: el('section', { className: `cal-col${day === c.today() ? ' today' : ''}` }, el('button', { type: 'button', className: 'cal-open', 'aria-label': `Open ${c.titleOf('day', day)}`, onclick: () => openDay(day) }, el('small', { textContent: new Date(day).toLocaleDateString([], { weekday: 'short' }) }), el('b', { textContent: String(new Date(day).getDate()) })), list) } })
    const grid = el('div', { className: 'cal-week' }, ...cols.map(x => x.node)); body.replaceChildren(grid)
    watch(ui, grid, span, got => { said.textContent = note(got) || got.empty; for (const x of cols) { const list = c.onDay(got.events, x.day); x.list.replaceChildren(...list.length ? list.map(e => eventButton(ui, e, x.day)) : got.waiting ? [] : [el('span', { className: 'cal-soft', textContent: 'Nothing' })]) } })
  }
  function monthView() {
    const span = c.spanOf('month', look.date), mo = new Date(look.date).getMonth(), days = c.daysOf(span)
    const cells = days.map(day => { const list = el('span', { className: 'cal-few' }), b = el('button', { type: 'button', className: `cal-cell${new Date(day).getMonth() === mo ? '' : ' other'}${day === c.today() ? ' today' : ''}`, onclick: () => openDay(day) }, el('b', { textContent: String(new Date(day).getDate()) }), list); return { day, list, b } })
    const grid = el('div', { className: 'cal-month' }, ...days.slice(0, 7).map(d => el('span', { className: 'cal-dow', 'aria-hidden': 'true', textContent: new Date(d).toLocaleDateString([], { weekday: 'short' }) })), ...cells.map(x => x.b)); body.replaceChildren(grid)
    watch(ui, grid, span, got => { said.textContent = note(got) || got.empty; for (const { day, list, b } of cells) {
      const all = c.onDay(got.events, day), shown = all.length > 3 ? all.slice(0, 2) : all; b.setAttribute('aria-label', `${c.titleOf('day', day)}, ${got.waiting ? 'loading' : c.many(all.length).toLowerCase()}`)
      list.replaceChildren(...shown.map(e => el('span', { className: `cal-chip c${e.calendar.color}`, textContent: e.title })), ...all.length > shown.length ? [el('small', {}, `+${all.length - shown.length}`, el('span', { textContent: ' more' }))] : [])
    } })
  }
  function draw() { controls(); switches(); ({ day: dayView, week: weekView, month: monthView })[look.view]() }
  // Left open overnight, the page goes on to the new day.
  ui.onPaint(() => { const now = c.today(); if (now !== look.now) { if (look.date === look.now) look.date = now; look.now = now; draw() } })
  setTimeout(draw); return page
}

// Today's events for the dashboard. All of it opens the page.
export function todayCard(ui, most = 5) {
  const { el } = ui, list = el('span', { className: 'cal-list' }), day = el('b'), node = el('button', { type: 'button', className: 'cal-today', onclick: () => { showToday(); ui.open() } }, day, list); let shown = 0, drawn = ''
  const show = got => {
    const all = c.onDay(got.events, shown), left = all.filter(e => !past(e)), rows = left.slice(0, left.length > most ? most - 1 : most), more = left.length - rows.length
    const words = got.none ? 'No calendar is chosen yet.' : !all.length ? got.waiting ? 'Loading' : got.trouble.length ? '' : 'Nothing today.' : left.length ? '' : 'Nothing else today.', key = JSON.stringify([shown, rows.map(e => [e.title, e.start, e.calendar.color]), more, words, got.trouble])
    if (key === drawn) return; drawn = key; day.textContent = c.titleOf('day', shown)
    list.replaceChildren(...rows.map(e => el('span', { className: `cal-one c${e.calendar.color}` }, el('time', { textContent: c.timeOn(e, shown) }), el('span', { textContent: e.title }))), ...[words, more > 0 && `${more} more today`, got.trouble.length && `Not up to date: ${got.trouble.join(', ')}.`].filter(Boolean).map(w => el('span', { className: 'cal-soft', textContent: w })))
  }
  let last
  ui.onPaint(() => { if (c.today() !== shown) { shown = c.today(); watch(ui, node, { start: shown, end: c.nextDay(shown) }, got => show(last = got), true) } else if (last) show(last) })
  return node
}

// ---- Settings ----
let way = 'apple', told = null
const filled = { username: '', name: '', url: '' }
// A public calendar has no guide of its own, because every site names its link differently.
const GUIDES = { apple: ['https://support.apple.com/102654', 'Apple’s guide'], google: ['https://support.google.com/calendar/answer/37648', 'Google’s guide'] }
// What is chosen, in a few words, for the closed section.
export const calendarState = () => failed || !kept ? 'Not loaded' : kept.on ? `On, ${many(kept.show.length, 'calendar')} chosen` : 'Off'
export function calendarSettings(ui) {
  const { el, btn, flip } = ui, soft = words => el('p', { className: 'cal-soft', textContent: words })
  if (failed || !kept) return [soft('The calendar choices could not be loaded. Refresh the page to try again.')]
  const line = (name, about, on, press) => el('li', { className: 'cal-line' }, el('span', {}, el('b', { textContent: name }), about ? el('small', { textContent: about }) : ''), flip(name, on, () => { press(); document.querySelector(`.cal-line [aria-label="${CSS.escape(name)}"]`)?.focus() }))
  const top = el('ul', { className: 'cal-lines' }, line('Show a calendar', 'Adds a Calendar tab. It only reads your events and never changes them.', kept.on, () => save(ui, { on: !kept.on })))
  if (!kept.on) return [top]
  const all = c.listCalendars(ui.states(), ui.reg())
  const choices = el('ul', { className: 'cal-lines' }, line('Today on the dashboard', 'Press it to open the whole day.', kept.today, () => save(ui, { today: !kept.today })), line('Also for view only people', 'They can still find every calendar in Home Assistant itself.', kept.guests, () => save(ui, { guests: !kept.guests })))
  const shown = all.length ? el('ul', { className: 'cal-lines' }, ...all.map(x => line(x.name, x.from, kept.show.includes(x.id), () => save(ui, c.flipped(kept, x.id))))) : soft('Home Assistant has no calendars yet. Connect one below.')

  const form = el('div'), draw = () => {
    const input = (label, props, key) => { const i = el('input', { required: true, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, ...props, ...key ? { value: filled[key], oninput: () => { filled[key] = i.value } } : {} }); return { i, node: el('label', { className: 'cal-field' }, el('span', { textContent: label }), i) } }
    const apple = way === 'apple', link = way === 'link', guide = GUIDES[way] ? el('p', { className: 'cal-soft' }, el('a', { href: GUIDES[way][0], target: '_blank', rel: 'noreferrer', textContent: GUIDES[way][1] })) : '', answer = el('p', { className: `cal-told${told?.done ? ' done' : ''}`, role: 'status', textContent: told?.words || '' }), press = el('button', { className: btn, textContent: 'Connect' })
    const a = apple ? input('Apple Account email', { type: 'email', maxLength: 200 }, 'username') : input('Name to show', { type: 'text', maxLength: 40, placeholder: link ? 'Holidays' : 'Family' }, 'name'), b = apple ? input('App-specific password', { type: 'password', maxLength: 40, placeholder: 'abcd-efgh-ijkl-mnop' }) : link ? input('Link to the calendar', { type: 'text', inputMode: 'url', maxLength: 1000, placeholder: 'webcal://…' }) : input('Secret address in iCal format', { type: 'password', maxLength: 500, placeholder: 'https://calendar.google.com/calendar/ical/…' })
    const say = (words, done = false) => { told = words ? { words, done } : null; answer.textContent = words; answer.classList.toggle('done', done) }
    const submit = async e => {
      e.preventDefault(); if (press.disabled) return
      const sent = apple ? c.appleFields({ username: a.i.value, password: b.i.value }) : (link ? c.linkFields : c.googleFields)({ name: a.i.value, url: b.i.value })
      if (sent.problem) return say(sent.problem)
      press.disabled = true; press.textContent = 'Connecting'; say('')
      let got; try { got = await calendarPost(ui.auth(), 'connect', sent) } catch { got = { problem: 'That did not reach Home Assistant. Wait a minute, then try again.' } }
      press.disabled = false; press.textContent = 'Connect'; if (got.done) { b.i.value = ''; if (!apple) { a.i.value = ''; filled.name = '' } }
      say(got.done ? 'Connected. It appears in the list above in a moment. Turn on what everyone here may see.' : got.problem, !!got.done)
      // The list may have been drawn again while this was waiting.
      if (!form.isConnected) ui.build()
    }
    const steps = apple ? ['At account.apple.com, open Sign-In and Security, then App-Specific Passwords.', 'Make one and name it Home Assistant.', 'Enter it here with the email address of your Apple Account.'] : link ? ['On the calendar’s page, look for Subscribe, iCal or Add to calendar.', 'Copy its link. It starts with webcal:// or ends with .ics.', 'Give it a name and paste the link here.'] : ['On a computer, open Google Calendar, then Settings.', 'On the left, pick your calendar and go to Integrate calendar.', 'Copy “Secret address in iCal format” and paste it here.']
    form.replaceChildren(el('div', { className: 'seg', role: 'group', 'aria-label': 'Which calendar to connect' }, ...[['apple', 'Apple Calendar'], ['google', 'Google Calendar'], ['link', 'Public calendar']].map(([id, name]) => el('button', { type: 'button', textContent: name, 'aria-pressed': String(id === way), onclick: () => { way = id; told = null; draw(); form.querySelector('[aria-pressed=true]').focus() } }))),
      el('ol', { className: 'cal-steps-list' }, ...steps.map(t => el('li', { textContent: t }))), guide, el('form', { className: 'cal-form', onsubmit: submit }, a.node, b.node, press), answer, soft(link ? 'Your Home Assistant reads the calendar at this link and keeps the link. To disconnect, remove it there under Settings, Devices & services.' : 'This goes straight to your Home Assistant, which signs in and keeps it. This page doesn’t. To disconnect, remove it in Home Assistant under Settings, Devices & services.'))
  }
  draw()
  return [top, choices, fold(el, { id: 'calendar-list', title: 'Calendars to show', state: all.length ? `${all.filter(x => kept.show.includes(x.id)).length} of ${all.length}` : 'None yet', part: true }, shown), fold(el, { id: 'calendar-connect', title: 'Connect a calendar', state: 'Apple, Google or a public link', part: true }, form)]
}

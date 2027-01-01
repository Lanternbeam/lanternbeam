import test from 'node:test'
import assert from 'node:assert/strict'
import * as c from '../public/calendar.js'
import { checkedCalendar, connect } from '../src/calendar.mjs'
import worker from '../src/worker.mjs'

const at = (y, mo, d, h = 0, min = 0) => +new Date(y, mo - 1, d, h, min), iso = t => new Date(t).toISOString(), cal = { id: 'calendar.a', name: 'A', color: 0 }
const ev = (title, start, end) => c.readEvents([{ summary: title, start: typeof start === 'number' ? iso(start) : start, end: typeof end === 'number' ? iso(end) : end }], cal)[0]

test('the calendar is off until someone turns it on, and view only people need a yes of their own', () => {
  assert.equal(c.OFF.on, false); assert.equal(c.mayOpen(undefined, false), false); assert.equal(c.mayOpen(c.OFF, false), false)
  assert.equal(c.mayOpen({ ...c.OFF, on: true }, false), true); assert.equal(c.mayOpen({ ...c.OFF, on: true }, true), false); assert.equal(c.mayOpen({ ...c.OFF, on: true, guests: true }, true), true)
})

test('only chosen calendars are read, and they keep their color', () => {
  const s = (id, name) => [id, { entity_id: id, state: 'off', attributes: { friendly_name: name } }], states = Object.fromEntries([s('calendar.b', 'Work'), s('calendar.a', 'Family'), s('calendar.c', 'Hidden'), s('light.x', 'Lamp')])
  const reg = { entities: [{ entity_id: 'calendar.a', platform: 'caldav' }, { entity_id: 'calendar.b', platform: 'remote_calendar' }, { entity_id: 'calendar.c', platform: 'caldav', hidden_by: 'user' }] }
  assert.deepEqual(c.listCalendars(states, reg).map(x => [x.name, x.slow]), [['Family', false], ['Work', true]])
  assert.deepEqual(c.chosen({ show: ['calendar.gone', 'calendar.b'] }, states, reg).map(x => [x.id, x.color]), [['calendar.b', 1]])
  assert.deepEqual(c.flipped({ on: true, show: ['calendar.a'] }, 'calendar.a').show, [])
})

test('a calendar switched off on the tab stays off in this browser, whatever the storage holds', () => {
  const box = v => ({ getItem: () => v })
  assert.deepEqual(c.readHidden(box(null)), []); assert.deepEqual(c.readHidden(box('{oops')), []); assert.deepEqual(c.readHidden(box('{"a":1}')), []); assert.deepEqual(c.readHidden({ getItem() { throw new Error('refused') } }), [])
  assert.deepEqual(c.readHidden(box('["calendar.a",7,null]')), ['calendar.a'])
  assert.deepEqual(c.withHidden(['calendar.a'], 'calendar.b', true), ['calendar.a', 'calendar.b']); assert.deepEqual(c.withHidden(['calendar.a'], 'calendar.a', false), []); assert.deepEqual(c.withHidden(['calendar.a'], 'calendar.a', true), ['calendar.a'])
})

test('a whole day is that day here, and ends before the next one', () => {
  const e = ev('Trip', '2027-03-12', '2027-03-15'); assert.equal(e.start, at(2027, 3, 12)); assert.equal(e.whole, true)
  for (const [d, n] of [[11, 0], [12, 1], [14, 1], [15, 0]]) assert.equal(c.onDay([e], at(2027, 3, d)).length, n, `March ${d}`)
  assert.match(c.timeWords(e), /12.* to .*14/); assert.match(c.timeWords(ev('One', '2027-03-12', '2027-03-13')), /, all day$/)
  assert.deepEqual(c.readEvents([{ summary: 'broken' }, null], cal), []); assert.deepEqual(c.readEvents(null, cal), [])
})

test('an event past midnight is on both days, and one without a length is on one', () => {
  const late = ev('Film', at(2027, 1, 5, 23), at(2027, 1, 6, 1)), moment = ev('Reminder', at(2027, 1, 6), at(2027, 1, 6))
  assert.equal(c.onDay([late], at(2027, 1, 5)).length, 1); assert.equal(c.onDay([late], at(2027, 1, 6)).length, 1); assert.match(c.timeOn(late, at(2027, 1, 6)), /^Until/)
  assert.equal(c.onDay([moment], at(2027, 1, 6)).length, 1); assert.equal(c.onDay([moment], at(2027, 1, 5)).length, 0)
  const ends = ev('Evening', at(2027, 1, 5, 20), at(2027, 1, 6)); assert.equal(c.onDay([ends], at(2027, 1, 6)).length, 0, 'it ends at midnight'); assert.equal(c.lanes([ends], at(2027, 1, 5))[0].to, 1440)
})

test('events at the same time stand side by side, others get the full width', () => {
  const day = at(2027, 1, 5), list = [ev('A', at(2027, 1, 5, 9), at(2027, 1, 5, 11)), ev('B', at(2027, 1, 5, 10), at(2027, 1, 5, 12)), ev('C', at(2027, 1, 5, 11), at(2027, 1, 5, 12)), ev('D', at(2027, 1, 5, 14), at(2027, 1, 5, 14, 5)), ev('Trip', '2027-01-04', '2027-01-08')]
  assert.deepEqual(c.lanes(list, day).map(x => [x.event.title, x.lane, x.of]), [['A', 0, 2], ['B', 1, 2], ['C', 0, 2], ['D', 0, 1]])
  assert.equal(c.lanes(list, day)[3].to - c.lanes(list, day)[3].from, c.LEAST)
})

test('a month is shown in whole weeks, and stepping keeps the day where it can', () => {
  const s = c.spanOf('month', at(2027, 1, 15)); assert.equal(new Date(s.start).getDay(), 0); assert.equal((c.daysOf(s).length) % 7, 0); assert.ok(s.start <= at(2027, 1, 1) && s.end > at(2027, 1, 31))
  for (let mo = 1; mo <= 12; mo++) assert.equal(c.daysOf(c.spanOf('month', at(2027, mo, 10))).length % 7, 0, 'also when the clocks change')
  assert.equal(c.move('month', at(2027, 1, 31), 1), at(2027, 2, 28)); assert.equal(c.move('week', at(2027, 1, 1), -1), at(2026, 12, 25)); assert.equal(c.move('day', at(2027, 12, 31), 1), at(2028, 1, 1)); assert.equal(c.inMonth(2028, 1, 31), at(2028, 2, 29))
})

test('notes are shown as words, never as a web page', () => {
  assert.equal(c.plain('<p>Bring the <b>card</b></p><br>5 &lt; 6 &amp; more'), 'Bring the card\n\n5 < 6 & more'); assert.equal(c.plain('a < b'), 'a < b'); assert.equal(c.plain(null), '')
})

test('only an app-specific password and a Google address are accepted', () => {
  assert.equal(c.appleFields({ username: 'alex@example.com', password: 'ABCD efgh-ijklmnop' }).password, 'abcd-efgh-ijkl-mnop')
  for (const password of ['MyRealPassword1!', '', 'abcd-efgh']) assert.match(c.appleFields({ username: 'alex@example.com', password }).problem, /app-specific/)
  assert.ok(c.appleFields({ username: 'alex', password: 'abcdefghijklmnop' }).problem)
  const good = 'https://calendar.google.com/calendar/ical/alex%40example.com/private-0a1b2c/basic.ics'
  assert.equal(c.googleFields({ name: ' Family ', url: good }).name, 'Family'); assert.ok(c.googleFields({ name: '', url: good }).problem)
  for (const url of ['http://192.168.1.1/calendar/ical/a/private-1/basic.ics', 'https://calendar.google.com.evil.com/calendar/ical/a/private-1/basic.ics', 'https://calendar.google.com/calendar/embed?src=a', 'https://x@calendar.google.com/calendar/ical/a/private-1/basic.ics', 'file:///etc/passwd']) assert.ok(c.googleFields({ name: 'F', url }).problem, url)
})

test('a public calendar is taken by its link, over a secure connection', () => {
  for (const [given, url] of [['webcal://example.com/holidays.ics', 'https://example.com/holidays.ics'], [' WEBCAL://example.com/a?team=3 ', 'https://example.com/a?team=3'], ['http://example.com/a.ics', 'https://example.com/a.ics'], ['https://example.com/a.ics', 'https://example.com/a.ics']]) assert.deepEqual(c.linkFields({ name: ' Holidays ', url: given }), { kind: 'link', name: 'Holidays', url })
  for (const url of ['', 'holidays', 'file:///etc/passwd', 'javascript:alert(1)', 'https://localhost/a.ics', 'https://me:secret@example.com/a.ics', 'https://example.com/' + 'a'.repeat(1000)]) assert.ok(c.linkFields({ name: 'A', url }).problem, url)
  assert.match(c.linkFields({ name: '', url: 'webcal://example.com/a.ics' }).problem, /name/)
})

test('only known choices are saved', () => {
  const good = { on: true, show: ['calendar.a', 'calendar.a'], today: true, guests: false }
  assert.deepEqual(checkedCalendar({ ...good, password: 'x' }), { on: true, show: ['calendar.a'], today: true, guests: false })
  for (const bad of [null, [], {}, { ...good, on: 1 }, { ...good, show: ['light.a'] }, { ...good, show: 'calendar.a' }]) assert.equal(checkedCalendar(bad), null)
})

// Home Assistant's side of adding an integration.
function flows(t, ...answers) {
  const calls = []; t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push([init.method, url, init.body && JSON.parse(init.body), init.headers.Authorization]); const [status, data] = answers.shift() || [200, {}]; return new Response(JSON.stringify(data), { status }) }); return calls
}
const HOME = 'https://abc.ui.nabu.casa', form = (...names) => [200, { type: 'form', flow_id: 'F1', data_schema: names.map(name => ({ name })) }], apple = { kind: 'apple', username: 'alex@example.com', password: 'abcd-efgh-ijkl-mnop' }

test('a new calendar goes to Home Assistant, in the name of who asks', async t => {
  const calls = flows(t, form('url', 'username', 'password', 'verify_ssl'), [200, { type: 'create_entry', result: { entry_id: 'x' } }])
  assert.deepEqual(await connect(HOME, 'tok', apple), { done: true })
  assert.deepEqual(calls[0], ['POST', HOME + '/api/config/config_entries/flow', { handler: 'caldav' }, 'Bearer tok'])
  assert.deepEqual(calls[1].slice(1, 3), [HOME + '/api/config/config_entries/flow/F1', { url: 'https://caldav.icloud.com/', username: 'alex@example.com', password: 'abcd-efgh-ijkl-mnop', verify_ssl: true }])
  t.mock.restoreAll()
  const older = flows(t, form('calendar_name', 'url'), [200, { type: 'create_entry' }]), url = 'https://calendar.google.com/calendar/ical/a/private-1/basic.ics'
  assert.deepEqual(await connect(HOME, 'tok', { kind: 'google', name: 'Family', url }), { done: true }); assert.deepEqual(older[1][2], { calendar_name: 'Family', url }, 'an older version is not asked what it does not know'); t.mock.restoreAll()
  const open = flows(t, form('calendar_name', 'url', 'verify_ssl'), [200, { type: 'create_entry' }]); assert.deepEqual(await connect(HOME, 'tok', { kind: 'link', name: 'Holidays', url: 'webcal://example.com/h.ics' }), { done: true }); assert.equal(open[0][2].handler, 'remote_calendar'); assert.deepEqual(open[1][2], { calendar_name: 'Holidays', url: 'https://example.com/h.ics', verify_ssl: true })
})

test('what goes wrong is said in plain words, and the unfinished form is taken away', async t => {
  let calls = flows(t, form('url', 'username', 'password'), [200, { type: 'form', errors: { base: 'invalid_auth' } }]); assert.match((await connect(HOME, 'tok', apple)).problem, /did not accept/); assert.equal(calls[2][0], 'DELETE'); t.mock.restoreAll()
  flows(t, form('url'), [200, { type: 'abort', reason: 'already_configured' }]); assert.match((await connect(HOME, 'tok', apple)).problem, /already connected/); t.mock.restoreAll()
  flows(t, [404, {}]); assert.match((await connect(HOME, 'tok', apple)).problem, /too old/); t.mock.restoreAll()
  calls = flows(t); for (const bad of [{}, { kind: 'constructor' }, { ...apple, password: 'real password' }]) assert.ok((await connect(HOME, 'tok', bad)).problem); assert.equal(calls.length, 0, 'nothing is sent')
})

test('only a signed-in administrator can change or connect a calendar', async t => {
  let admin = false
  class Socket { constructor() { this.on = {}; setTimeout(() => this.say({ type: 'auth_required' })) } addEventListener(k, f) { this.on[k] = f } say(m) { this.on.message({ data: JSON.stringify(m) }) } close() {} send(raw) { const m = JSON.parse(raw); setTimeout(() => this.say(m.type === 'auth' ? { type: 'auth_ok' } : { id: 1, success: true, result: { id: 'u', is_admin: admin } })) } }
  t.mock.property(globalThis, 'WebSocket', Socket)
  const kept = [], env = { HOME_ADDRESS: HOME, LOGIN_LIMIT: { limit: async () => ({ success: true }) }, ACTIVITY_LIMIT: { limit: async () => ({ success: true }) }, ACTIVITY: { idFromName: n => n, get: () => ({ fetch: async (_, { body }) => { kept.push(JSON.parse(body)); return Response.json({ calendar: null }) } }) } }
  const ask = (act, body, token = 'tok') => worker.fetch(new Request(`https://h.example/calendar/${act}`, { method: 'POST', headers: { Origin: 'https://h.example', 'Content-Type': 'application/json', ...token && { Authorization: `Bearer ${token}` } }, body: JSON.stringify(body) }), env)
  const choice = { calendar: { on: true, show: [], today: true, guests: false } }
  for (const act of ['read', 'save', 'connect']) assert.equal((await ask(act, {}, null)).status, 401, act)
  const calls = flows(t, form('url', 'username', 'password'), [200, { type: 'create_entry' }])
  assert.equal((await ask('read', {})).status, 200); assert.equal((await ask('save', choice)).status, 403); assert.equal((await ask('connect', apple)).status, 403); assert.equal(calls.length, 0)
  admin = true; assert.equal((await ask('save', choice)).status, 200); assert.equal((await ask('save', { calendar: 1 })).status, 400); assert.deepEqual(await (await ask('connect', apple)).json(), { done: true })
  assert.doesNotMatch(JSON.stringify(kept), /abcd|alex/, 'the sign-in is not kept'); assert.equal((await ask('delete', {})).status, 404)
})

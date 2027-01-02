import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { Activity, KEEP, PAUSE } from '../src/activity.mjs'
import { checkWidget, SAMPLE } from '../public/ownwidgets.js'
import { checked } from '../src/settings.mjs'
import worker from '../src/worker.mjs'
import { eventWords, spentWords, visitRecorder, whenWords } from '../public/activity.js'

const MIN = 60000, T = Date.UTC(2026, 11, 29, 12)
const store = () => { const db = new DatabaseSync(':memory:'); return new Activity({ storage: { sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows.map(r => ({ ...r })) } } } } }) }

test('visits, time and what was opened are kept for each person', () => {
  const a = store(), { visit } = a.start({ user: 'ann', signedIn: true }, T)
  a.beat({ visit, seconds: 50, events: [{ kind: 'page', what: 'dash', ago: 60000 }, { kind: 'room', what: 'Kitchen', ago: 1000 }] }, T + MIN)
  assert.deepEqual(a.read({ user: 'ann' }).visits, [{ started: T, seconds: 50, events: [{ at: T, kind: 'page', what: 'dash' }, { at: T + 59000, kind: 'room', what: 'Kitchen' }] }])
  const later = a.start({ user: 'ann', visit }, T + 2 * MIN)
  assert.deepEqual(later, { visit, same: true }, 'a reload goes on with the same visit')
  assert.notEqual(a.start({ user: 'eve', visit }, T + 2 * MIN).visit, visit, "nobody can go on with someone else's visit")
  const all = a.read({}, T + 3 * MIN)
  assert.equal(all.since, T); assert.deepEqual(all.people.ann, { signedIn: T, last: { started: T, seconds: 50 }, week: 50 }); assert.equal(all.people.eve.signedIn, null)
})

test('made-up times and entries are not kept', () => {
  const a = store(), { visit } = a.start({ user: 'ann' }, T)
  a.beat({ visit, seconds: 99999, events: [{ kind: 'page', what: 'nonsense' }, { kind: 'link', what: 'x'.repeat(81) }, { kind: 'out', what: 'x' }, { kind: 'room', what: 'x'.repeat(81) }, { kind: 'room', what: 7 }, null, { kind: 'link', what: 'Router', ago: -5 }] }, T + MIN)
  a.beat({ visit, seconds: 'x', events: 'x' }, T + MIN)
  const [v] = a.read({ user: 'ann' }).visits
  assert.equal(v.seconds, 61); assert.deepEqual(v.events, [{ at: T + MIN, kind: 'link', what: 'Router' }])
  for (let i = 0; i < 30; i++) a.beat({ visit, seconds: 0, events: Array(60).fill({ kind: 'page', what: 'dash' }) }, T + MIN)
  assert.equal(a.read({ user: 'ann' }).visits[0].events.length, 1000)
})

test('a visit ends after half an hour, and old records go', () => {
  const a = store(), { visit } = a.start({ user: 'ann', signedIn: true }, T)
  assert.deepEqual(a.beat({ visit, seconds: 1 }, T + PAUSE + 1), { ended: true }); assert.deepEqual(a.beat({ visit: 'none', seconds: 1 }, T), { ended: true })
  a.start({ user: 'eve' }, T + KEEP + 1)
  assert.deepEqual(Object.keys(a.read({}, T + KEEP + 1).people), ['eve'])
})

const site = 'https://home.example.com', HOME = 'https://abc.ui.nabu.casa', id = '01234567-89ab-cdef-0123-456789abcdef'
function setup(t, user) {
  const kept = [], env = { HOME_ADDRESS: HOME, LOGIN_LIMIT: {}, ACTIVITY_LIMIT: { limit: async () => ({ success: true }) }, ACTIVITY: { idFromName: n => n, get: () => ({ fetch: async (_, o) => { kept.push(JSON.parse(o.body)); return Response.json({ ok: 1 }) } }) } }
  // A stand-in for Home Assistant's WebSocket.
  t.mock.property(globalThis, 'WebSocket', class {
    constructor(url) { assert.equal(url, 'wss://abc.ui.nabu.casa/api/websocket'); this.on = {}; setTimeout(() => this.say({ type: 'auth_required' })) }
    say(m) { queueMicrotask(() => this.on.message({ data: JSON.stringify(m) })) }
    addEventListener(k, f) { this.on[k] = f }
    send(s) { const m = JSON.parse(s); this.say(m.type === 'auth' ? { type: m.access_token === 'good' ? 'auth_ok' : 'auth_invalid' } : { id: 1, success: true, result: user }) }
    close() {}
  })
  return { kept, ask: (act, body, headers = {}) => worker.fetch(new Request(`${site}/activity/${act}`, { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), env) }
}
const good = { Authorization: 'Bearer good' }

test('the record knows people by their Home Assistant login, not by what they claim', async t => {
  const { kept, ask } = setup(t, { id: 'u1', is_admin: false })
  assert.equal((await ask('start', { user: 'someone', signedIn: true }, good)).status, 200)
  assert.deepEqual(kept.pop(), { act: 'start', user: 'u1', visit: null, signedIn: true })
  assert.equal((await ask('start', {})).status, 401); assert.equal((await ask('start', {}, { Authorization: 'Bearer bad' })).status, 401)
  assert.equal((await ask('start', {}, { ...good, Origin: 'https://evil.com' })).status, 403)
  assert.equal((await ask('beat', { visit: 'x' })).status, 400); assert.equal((await ask('beat', { visit: id, act: 'read', user: 'u1' })).status, 200)
  assert.equal(kept.pop().act, 'beat'); assert.equal(kept.length, 0)
})

test('only administrators can read the record', async t => {
  const view = setup(t, { id: 'u1', is_admin: false })
  assert.equal((await view.ask('read', {}, good)).status, 403); assert.equal((await view.ask('read', {})).status, 401); assert.equal(view.kept.length, 0); t.mock.restoreAll()
  const boss = setup(t, { id: 'u2', is_admin: true })
  assert.equal((await boss.ask('read', { user: 'u1' }, good)).status, 200); assert.deepEqual(boss.kept, [{ act: 'read', user: 'u1' }])
})

test('the camera choice is kept, also when no camera is chosen', () => {
  const a = store()
  assert.deepEqual(a.cameras(), { cameras: null })
  assert.deepEqual(a.allow({ cameras: ['camera.porch'] }), { cameras: ['camera.porch'] }); assert.deepEqual(a.allow({ cameras: [] }), { cameras: [] })
  a.start({ user: 'eve' }, T + 2 * KEEP); assert.deepEqual(a.cameras(), { cameras: [] }, 'it is not deleted with old visits')
})

test('anyone signed in can read the camera choice, but only administrators can change it', async t => {
  const view = setup(t, { id: 'u1', is_admin: false }), list = { cameras: ['camera.porch'] }
  assert.equal((await view.ask('../cameras/read', {})).status, 401); assert.equal((await view.ask('../cameras/save', list, good)).status, 403); assert.equal((await view.ask('../cameras/save', list)).status, 401); assert.equal(view.kept.length, 0)
  assert.equal((await view.ask('../cameras/read', { act: 'allow' }, good)).status, 200); assert.deepEqual(view.kept, [{ act: 'cameras' }]); t.mock.restoreAll()
  const boss = setup(t, { id: 'u2', is_admin: true })
  for (const cameras of [undefined, 'camera.porch', ['light.den'], ['camera.a b'], [7], Array(201).fill('camera.a')]) assert.equal((await boss.ask('../cameras/save', { cameras }, good)).status, 400)
  assert.equal(boss.kept.length, 0); assert.equal((await boss.ask('../cameras/save', list, good)).status, 200); assert.deepEqual(boss.kept, [{ act: 'allow', ...list }])
  assert.equal((await boss.ask('../activity/save', list, good)).status, 404); assert.equal((await boss.ask('../cameras/start', {}, good)).status, 404)
})

const chosen = { name: ' The Cottage ', links: [{ name: 'Router', url: 'http://192.0.2.1' }], off: ['solar'], plugs: { p1: 'switch.a', p2: '' }, fridge: '', right: { b1: 'Ann' }, walk: 15, doors: { 'binary_sensor.back': 'porch', 'binary_sensor.shed': '' }, maps: '3d', widgets: [{ id: 'home-porch', ...checkWidget(SAMPLE) }] }
test('the settings are checked, and kept apart from the camera choice', () => {
  const a = store(), clean = checked({ ...chosen, extra: 1 })
  assert.deepEqual(clean, { ...chosen, name: 'The Cottage', links: [{ name: 'Router', url: 'http://192.0.2.1/' }] })
  assert.deepEqual(a.settings(), { settings: null }); a.allow({ cameras: [] }); assert.deepEqual(a.set({ settings: clean }), { settings: clean }); assert.deepEqual(a.cameras(), { cameras: [] })
  for (const bad of [{ name: 'x'.repeat(41) }, { name: 7 }, { links: [{ name: 'x', url: 'javascript:alert(1)' }] }, { links: [{ name: 'x', url: 'https://a:b@c.com' }] }, { links: [{ name: ' ', url: 'https://c.com' }] }, { links: Array(6).fill(chosen.links[0]) }, { off: ['lights'] }, { plugs: { p1: 'light.a' } }, { plugs: { 'a b': '' } }, { plugs: [] }, { fridge: 'lock.door' }, { right: { b1: '' } }, { right: null }, { walk: 7 }, { walk: '15' }, { walk: null }, { doors: { 'light.a': 'x' } }, { doors: { 'binary_sensor.a': 'a b' } }, { doors: { 'binary_sensor.a': 7 } }, { doors: [1] }, { widgets: {} }, { widgets: null }, { widgets: [{ ...chosen.widgets[0], id: 'mine-x' }] }, { widgets: [{ ...chosen.widgets[0], parts: [] }] }, { widgets: [chosen.widgets[0], chosen.widgets[0]] }]) assert.equal(checked({ ...chosen, ...bad }), null, JSON.stringify(bad))
  assert.equal(checked(null), null); assert.equal(checked({}), null)
  const { walk, doors, widgets, ...older } = chosen; assert.deepEqual(checked(older).widgets, []); assert.equal(checked(older).walk, 30); assert.deepEqual(checked(older).doors, {})
})

test('anyone signed in can read the settings, but only administrators can change them', async t => {
  const view = setup(t, { id: 'u1', is_admin: false })
  assert.equal((await view.ask('../settings/read', {})).status, 401); assert.equal((await view.ask('../settings/save', { settings: chosen }, good)).status, 403); assert.equal(view.kept.length, 0)
  assert.equal((await view.ask('../settings/read', {}, good)).status, 200); assert.deepEqual(view.kept, [{ act: 'settings' }]); t.mock.restoreAll()
  const boss = setup(t, { id: 'u2', is_admin: true })
  assert.equal((await boss.ask('../settings/save', { settings: { name: 7 } }, good)).status, 400); assert.equal(boss.kept.length, 0)
  assert.equal((await boss.ask('../settings/save', { settings: chosen }, good)).status, 200); assert.equal(boss.kept[0].act, 'set'); assert.equal(boss.kept[0].settings.name, 'The Cottage')
})

function browser(answers = {}) {
  let t = T, on = true; const sent = [], kept = []
  const r = visitRecorder({ post: async (act, body) => { sent.push([act, body]); const a = answers[act]?.shift(); if (a instanceof Error) throw a; return a || (act === 'start' ? { visit: id } : {}) }, where: () => 'dash', visible: () => on, resume: () => null, keep: v => kept.push(v), now: () => t })
  const run = async min => { for (let i = 0; i < min * 12; i++) { t += 5000; await r.step() } }
  return { r, sent, kept, run, hide: v => { on = !v } }
}

test('time counts only while the page is on screen and in use', async () => {
  const b = browser(); await b.r.start(true)
  assert.deepEqual(b.sent[0], ['start', { visit: null, signedIn: true }]); assert.deepEqual(b.kept, [id])
  assert.deepEqual(b.sent[1][1].events.map(e => e.what), ['dash'])
  const total = () => Math.round(b.sent.filter(s => s[0] === 'beat').reduce((s, x) => s + x[1].seconds, 0))
  await b.run(10); assert.equal(total(), 120, 'a screen left alone stops counting')
  b.r.touch(); b.hide(true); await b.run(3); assert.equal(total(), 120)
})

test('a failed report is sent again, and a visit that ended starts a new one', async () => {
  const b = browser({ beat: [{}, new Error('offline'), { ended: true }] }); await b.r.start(false)
  b.r.note('page', 'lights'); b.r.note('page', 'lights'); await b.r.report(); await b.r.report(); await b.r.report()
  const beats = b.sent.filter(s => s[0] === 'beat').map(s => s[1].events.map(e => e.what))
  assert.deepEqual(beats, [['dash'], ['lights'], ['lights'], ['lights']]); assert.equal(b.sent.filter(s => s[0] === 'start').length, 2)
})

test('the record reads in plain words', () => {
  assert.equal(eventWords({ kind: 'page', what: 'bed' }), 'Opened Sleep Number'); assert.equal(eventWords({ kind: 'link', what: 'Router' }), 'Went to Router'); assert.equal(eventWords({ kind: 'out', what: 'out' }), 'Signed out'); assert.equal(eventWords({ kind: 'room', what: 'Porch' }), 'Opened the room Porch')
  assert.deepEqual([20, 100, 3600, 5400].map(spentWords), ['less than a minute', '2 min', '1 h', '1 h 30 min'])
  const now = new Date(2026, 11, 29, 12)
  assert.match(whenWords(+new Date(2026, 11, 29, 8), now), /^Today, 8/); assert.match(whenWords(+new Date(2026, 11, 28, 23), now), /^Yesterday/); assert.match(whenWords(+new Date(2026, 11, 20, 8), now), /20/)
})

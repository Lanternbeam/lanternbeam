import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import worker, { Activity } from '../src/worker.mjs'
import * as map from '../public/map.js'
import { checkedMap, checkedPlan, MOST_PLAN } from '../src/map.mjs'

const PLAN = '0123abcd-0123-4123-8123-0123456789ab'
const good = () => ({ floors: [{ id: 'f1', name: ' First floor ', plan: PLAN, ratio: 1.5, pale: true, rooms: [{ area: 'kitchen', parts: [[0.1, 0.1, 0.3, 0.4]] }], spots: { 'light.a': [0.2, 0.2] } }], show: { 'switch.b': false } })
const st = (id, state, attributes = {}) => ({ entity_id: id, state, attributes: { friendly_name: id, ...attributes } })

test('only a map that is right is kept', () => {
  assert.equal(checkedMap(good()).floors[0].name, 'First floor')
  assert.deepEqual(checkedMap({ ...good(), extra: 1, floors: [{ ...good().floors[0], extra: 1 }] }), checkedMap(good()), 'nothing unknown is kept')
  const bad = change => { const m = good(); change(m, m.floors[0]); assert.equal(checkedMap(m), null, String(change)) }
  bad(m => { m.floors.push(m.floors[0]) }); bad((m, f) => { f.plan = 'https://evil.com/a.png' }); bad((m, f) => { f.rooms[0].parts[0][2] = 1.4 }); bad((m, f) => { f.rooms[0].parts[0][2] = 0 })
  bad((m, f) => { f.rooms[0].area = '<b>' }); bad((m, f) => { f.spots['light.a'] = [0.1] }); bad((m, f) => { f.spots['light.a'] = [NaN, 0] }); bad((m, f) => { f.spots.nonsense = [0, 0] }); bad(m => { m.show['switch.b'] = 'yes' }); bad((m, f) => { f.ratio = 0 }); bad((m, f) => { f.name = ' ' })
  for (const v of [null, [], {}, { floors: {}, show: {} }, { floors: [null], show: {} }]) assert.equal(checkedMap(v), null)
})

test('only a picture is kept as a plan', () => {
  assert.deepEqual(checkedPlan({ type: 'image/png', data: 'iVBORw0KGgoAAAA=', more: 1 }), { type: 'image/png', data: 'iVBORw0KGgoAAAA=' })
  for (const v of [null, { type: 'image/svg+xml', data: 'PHN2Zz4=' }, { type: 'image/png', data: 'PHN2Zz4=' }, { type: 'image/jpeg', data: '/9j/<script>' }, { type: 'toString', data: 'x' }, { type: 'image/jpeg', data: '/9j/' + 'A'.repeat(MOST_PLAN) }]) assert.equal(checkedPlan(v), null)
})

test('devices of a room: many switches of one device wait to be chosen, and a group is not shown beside its lights', () => {
  const states = Object.fromEntries([st('light.a', 'on'), st('light.all', 'on', { entity_id: ['light.a'] }), st('switch.one', 'off'), st('switch.x', 'on'), st('switch.y', 'on'), st('binary_sensor.d', 'on', { device_class: 'door' }), st('sensor.t', '70', { device_class: 'temperature' }), st('camera.c', 'idle'), st('number.n', '3')].map(s => [s.entity_id, s]))
  const reg = { entities: [['switch.one', 'd1'], ['switch.x', 'd2'], ['switch.y', 'd2']].map(([entity_id, device_id]) => ({ entity_id, device_id })), devices: [{ id: 'p', area_id: 'k' }] }
  const room = { id: 'k', controls: ['light.a', 'light.all', 'switch.one', 'switch.x', 'switch.y', 'number.n'], readings: ['binary_sensor.d', 'sensor.t'], cameras: ['camera.c'] }
  const things = map.thingsIn(room, states, reg, { printers: [], fridge: { device: 'none', doors: [] } }), shown = m => things.filter(t => map.isShown(t, m)).map(t => t.id)
  assert.deepEqual(shown(map.EMPTY), ['light.a', 'switch.one', 'binary_sensor.d', 'camera.c'])
  const chosen = map.withShown(map.withShown(map.EMPTY, things.find(t => t.id === 'switch.x'), true), things[0], false)
  assert.deepEqual(shown(chosen), ['switch.one', 'switch.x', 'binary_sensor.d', 'camera.c'])
  assert.deepEqual(map.withShown(chosen, things[0], true).show, { 'switch.x': true }, 'the usual choice is not kept')
})

test('what a device says, and what a press does', () => {
  const states = { 'light.a': st('light.a', 'on'), 'lock.l': st('lock.l', 'locked'), 'lock.o': st('lock.o', 'unlocked'), 'binary_sensor.d': st('binary_sensor.d', 'on'), 'light.z': st('light.z', 'unavailable') }
  assert.deepEqual(map.thingNow({ id: 'light.a', kind: 'light' }, states), { on: true, alert: false, down: false, says: 'On' }); assert.equal(map.pressOf({ id: 'light.a', kind: 'light' }, states).service, 'turn_off')
  assert.equal(map.thingNow({ id: 'lock.l', kind: 'lock' }, states).alert, false); assert.equal(map.thingNow({ id: 'lock.o', kind: 'lock' }, states).alert, true)
  assert.match(map.pressOf({ id: 'lock.l', kind: 'lock' }, states).control.confirm, /Unlock/, 'unlocking still asks')
  assert.equal(map.pressOf({ id: 'binary_sensor.d', kind: 'door' }, states), null)
  assert.equal(map.thingNow({ id: 'light.z', kind: 'light' }, states).down, true); assert.equal(map.pressOf({ id: 'light.z', kind: 'light' }, states), null); assert.equal(map.pressOf({ id: 'gone.x', kind: 'light' }, states), null)
})

test('devices without a place are spread inside their room, away from its name', () => {
  for (const n of [1, 2, 5, 12, 40]) {
    const at = map.spread([[0.2, 0.3, 0.2, 0.4]], n, 0.8)
    assert.equal(at.length, n); assert.equal(new Set(at.map(String)).size, n)
    for (const [x, y] of at) assert.ok(x > 0.2 && x < 0.4 && y > 0.3 && y < 0.7 && Math.abs(y - 0.5) > 0.04)
  }
  const [a, b] = map.placed([{ id: 'light.a' }, { id: 'light.b' }], [[0, 0, 1, 1]], { ratio: 1, spots: { 'light.a': [0.9, 0.9] } })
  assert.deepEqual(a.at, [0.9, 0.9]); assert.equal(b.at.length, 2)
})

test('a room fills the window, and the whole floor fits in it', () => {
  assert.deepEqual(map.viewOf(1000, 500, 1), { width: 500, height: 500, left: 250, top: 0 })
  const v = map.viewOf(1000, 500, 1, [0.5, 0.5, 0.25, 0.25], 0.8)
  assert.equal(v.left + v.width * 0.625, 500); assert.equal(v.top + v.height * 0.625, 250); assert.ok(Math.abs(v.height * 0.25 - 400) < 1e-9)
  assert.equal(map.viewOf(1000, 500, 1, [0.5, 0.5, 0.001, 0.001]).width, 3500, 'a tiny room is not blown up without end')
})

test('rooms are drawn, moved and sized without leaving the plan', () => {
  assert.deepEqual(map.drawnPart([0.5, 0.5], [0.2, 1.3]), [0.2, 0.5, 0.3, 0.5]); assert.equal(map.drawnPart([0.5, 0.5], [0.505, 0.9]), null)
  assert.deepEqual(map.shifted([0.8, 0, 0.1, 0.1], 0.5, -0.5), [0.9, 0, 0.1, 0.1])
  assert.deepEqual(map.resized([0.2, 0.2, 0.4, 0.4], 0, [0.1, 0.3]), [0.1, 0.3, 0.5, 0.3]); assert.deepEqual(map.resized([0.2, 0.2, 0.4, 0.4], 3, [0, 0]), [0.2, 0.2, map.SMALL, map.SMALL])
  const m = good(), more = map.withPart(m, 'f1', 'kitchen', [0.5, 0.1, 0.1, 0.1])
  assert.equal(more.floors[0].rooms[0].parts.length, 2); assert.equal(m.floors[0].rooms[0].parts.length, 1); assert.equal(map.withParts(more, 'f1', 'kitchen', []).floors[0].rooms.length, 0)
  assert.deepEqual(map.withSpot(m, 'f1', 'light.a', [2, -1]).floors[0].spots['light.a'], [1, 0]); assert.equal(map.newFloorId(m), 'f2')
  assert.ok(checkedMap(map.withSpot(more, 'f1', 'printer.AB12', [0.3, 0.123456])))
})

test('a saved copy can be read again, and nothing else is taken for one', () => {
  const plans = { [PLAN]: { type: 'image/png', data: 'iVBORw0KGgo=' } }
  assert.deepEqual(map.unpacked(map.packed(good(), plans)), { map: good(), plans })
  for (const v of ['', '{}', 'null', '[]', JSON.stringify({ lanternbeam: 'map', map: good(), plans: {} })]) assert.equal(map.unpacked(v), null)
})

// The Worker and its storage together, with a stand-in for Home Assistant.
function setup(t, admin) {
  const db = new DatabaseSync(':memory:'), kept = new Activity({ storage: { sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows.map(r => ({ ...r })) } } } } }), site = 'https://home.example.com'
  const env = { HOME_ADDRESS: 'https://abc.ui.nabu.casa', ACTIVITY_LIMIT: { limit: async () => ({ success: true }) }, ACTIVITY: { idFromName: n => n, get: () => ({ fetch: (url, init) => kept.fetch(new Request(url, init)) }) } }
  t.mock.property(globalThis, 'WebSocket', class {
    constructor() { this.on = {}; setTimeout(() => this.say({ type: 'auth_required' })) }
    say(m) { queueMicrotask(() => this.on.message({ data: JSON.stringify(m) })) }
    addEventListener(k, f) { this.on[k] = f }
    send(s) { const m = JSON.parse(s); this.say(m.type === 'auth' ? { type: m.access_token === 'good' ? 'auth_ok' : 'auth_invalid' } : { id: 1, success: true, result: { id: 'u', is_admin: admin } }) }
    close() {}
  })
  return { kept, ask: async (path, body, token = 'good') => { const r = await worker.fetch(new Request(site + path, { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...token ? { Authorization: `Bearer ${token}` } : {} }, body: JSON.stringify(body) }), env); return { status: r.status, body: await r.json() } } }
}
const PICTURE = { type: 'image/png', data: 'iVBORw0KGgo=' }

test('an administrator keeps the map, and floor plans are only for people who signed in', async t => {
  const { kept, ask } = setup(t, true)
  assert.deepEqual((await ask('/map/read', {})).body, { map: null })
  const { id } = (await ask('/plan/save', PICTURE)).body, wanted = good(); wanted.floors[0].plan = id
  assert.equal((await ask('/map/save', { map: wanted })).status, 200); assert.equal((await ask('/map/read', {})).body.map.floors[0].plan, id)
  assert.deepEqual((await ask('/plan/read', { id })).body, { plan: PICTURE })
  for (const token of ['', 'bad']) for (const [path, body] of [['/map/read', {}], ['/plan/read', { id }], ['/map/save', { map: wanted }], ['/plan/save', PICTURE]]) assert.equal((await ask(path, body, token)).status, 401, path)
  assert.equal((await ask('/plan/save', { type: 'image/svg+xml', data: 'PHN2Zz4=' })).status, 400); assert.equal((await ask('/map/save', { map: { floors: 7 } })).status, 400); assert.equal((await ask('/plan/read', { id: "' OR 1=1" })).status, 400)
  assert.equal((await ask('/plan/save', { type: 'image/png', data: 'iVBORw0KGgo' + 'A'.repeat(1000001) })).status, 200, 'a real picture fits')
  // Pictures nobody uses go once they are an hour old.
  kept.draw({ map: checkedMap(wanted) }, Date.now() + 7200000)
  assert.deepEqual((await ask('/plan/read', { id })).body.plan, PICTURE); assert.equal(kept.rows('SELECT COUNT(*) AS n FROM plans')[0].n, 1)
})

test('someone who is not an administrator sees the map but cannot change it', async t => {
  const { ask } = setup(t, false)
  assert.equal((await ask('/map/read', {})).status, 200); assert.equal((await ask('/map/save', { map: good() })).status, 403); assert.equal((await ask('/plan/save', PICTURE)).status, 403)
})

test('the names of the rooms are written unless that is turned off, and the choice is kept', () => {
  const m = good(); assert.equal(map.hasNames(m.floors[0]), true); assert.ok(!('names' in checkedMap(m).floors[0]))
  const off = map.withFloor(m, 'f1', { names: false }); assert.equal(map.hasNames(checkedMap(off).floors[0]), false)
  assert.equal(map.hasNames(checkedMap(map.withFloor(off, 'f1', { names: true })).floors[0]), true)
  assert.equal(checkedMap(map.withFloor(m, 'f1', { names: 'no' })), null)
})

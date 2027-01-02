import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { Activity } from '../src/activity.mjs'
import { checkedHouse, STUFF } from '../src/house.mjs'
import worker, { LONGEST } from '../src/worker.mjs'
import { devicesOn, lightsAt, nearest, packed, ring, unpacked, withSpot } from '../public/house3d.js'
import { buildRooms } from '../public/model.js'
import { equipment } from '../public/settings.js'
import { house, registry, states } from './practice/home.mjs'

const reg = { areas: registry.area, devices: registry.device, entities: registry.entity, floors: registry.floor }, kit = equipment(states, reg, { off: [], right: {}, plugs: {}, fridge: null }), rooms = buildRooms(states, reg, new Set([kit.fridge?.device])), here = (h = house, map = null) => devicesOn(h, rooms, states, reg, kit, map)
const change = more => ({ ...structuredClone(house), ...more })

test('a good 3D map is kept as it is, without anything else in the file', () => {
  assert.deepEqual(checkedHouse({ ...house, extra: 'x' }), house); assert.ok(STUFF.includes('planks'))
})
test('a 3D map with anything wrong in it is refused', () => {
  for (const bad of [null, [], {}, change({ bounds: [0, 0, 0, 5] }), change({ rooms: [] }), change({ parts: [['script', 'x']] }), change({ parts: [['box', 'url(x)', [1, 1], [1, 1, 1], 0, 0]] }), change({ parts: [['box', '#ffffff', [1, NaN], [1, 1, 1], 0, 0]] }), change({ parts: [['box', '#ffffff', [1, 1e9], [1, 1, 1], 0, 0]] }), change({ parts: [['wall', [0, 0], [1, 1], [[0, 1, 'portal']]]] }), change({ parts: [['constructor']] }),
    change({ rooms: [{ area: '../x', name: 'A', at: [1, 1], size: 4 }] }), change({ rooms: [{ area: 'a', name: '', at: [1, 1], size: 4 }] }), change({ spots: { 'not a thing': [1, 1, 1] } }), change({ spots: { 'light.a': [1, 1] } }), change({ parts: Array(3001).fill(house.parts[0]) })]) assert.equal(checkedHouse(bad), null, JSON.stringify(bad)?.slice(0, 80))
})
test('devices stand where they were put, and the rest around the middle of their room', () => {
  const list = here(), find = id => list.find(t => t.id === id)
  assert.deepEqual(find('light.living_room_lamp').at, [3, 23, 4]); assert.equal(new Set(list.map(t => t.id)).size, list.length, 'a room with two places has its devices once')
  for (const t of list) { assert.equal(t.at.length, 3); assert.ok(t.at.every(Number.isFinite), t.id) }
  assert.ok(!list.some(t => t.area === 'office'), 'a room that is not on it brings nothing'); assert.ok(!here(house, { show: { 'light.kitchen_island': false } }).some(t => t.id === 'light.kitchen_island'), 'what the flat map hides is hidden here too')
})
test('a light lights up the part of the room it stands in', () => {
  const moved = here(withSpot(house, 'light.kitchen_island', [31, 11.004, 4])); assert.deepEqual(lightsAt(moved, 2), ['light.kitchen_island']); assert.deepEqual(lightsAt(moved, 1), []); assert.deepEqual(lightsAt(here(), 1), ['light.kitchen_island'])
  assert.deepEqual(house.spots['light.kitchen_island'], undefined, 'the old one is left alone'); assert.deepEqual(withSpot(house, 'light.a', [1.23456, 2, 3]).spots['light.a'], [1.23, 2, 3])
})
test('a press on the floor finds its room, and outside there is none', () => {
  assert.equal(nearest(house, [9, 16], null, 1.1), 0); assert.equal(nearest(house, [31, 11], null, 1.1), 2); assert.equal(nearest(house, [200, 200], null, 1.1), -1)
  assert.equal(new Set(ring(20, [0, 0], 12).map(String)).size, 20)
})
test('a saved copy can be loaded again, and another file can not', () => {
  assert.deepEqual(unpacked(packed(house)), house); for (const bad of ['', '{}', '{"lanternbeam":"map"}', '{"lanternbeam":"3d-map","house":{}}']) assert.equal(unpacked(bad), null)
})
test('the 3D map is kept, and null takes it away', () => {
  const db = new DatabaseSync(':memory:'), kept = new Activity({ storage: { sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows.map(r => ({ ...r })) } } } } })
  assert.deepEqual(kept.house(), { house: null }); assert.deepEqual(kept.build({ house }), { house }); assert.deepEqual(kept.house(), { house }); assert.deepEqual(kept.build({ house: null }), { house: null })
})
test('nobody reads or saves it without signing in', async () => {
  const env = { HOME_ADDRESS: 'https://abcdef.ui.nabu.casa', ACTIVITY_LIMIT: { limit: async () => ({ success: true }) } }
  for (const act of ['read', 'save']) { const r = await worker.fetch(new Request(`https://x.test/house/${act}`, { method: 'POST', headers: { Origin: 'https://x.test', 'Content-Type': 'application/json' }, body: '{}' }), env); assert.equal(r.status, 401) }
  assert.ok(LONGEST['/house/save'] > 400000)
})

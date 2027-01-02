import test from 'node:test'
import assert from 'node:assert/strict'
import { arranged, homeOf, orderOf, putIn, tidy } from '../public/lightorder.js'
import { byFloor } from '../public/lights.js'

const reg = { floors: [{ floor_id: 'f1', name: 'Ground', level: 0 }, { floor_id: 'f2', name: 'Upstairs', level: 1 }], areas: [['den', 'f1'], ['hall', 'f1'], ['bed', 'f2']].map(([area_id, floor_id]) => ({ area_id, floor_id })) }
const room = (id, name, ...lights) => ({ id, name, lights }), rooms = [room('bed', 'Bed', 'light.b1'), room('den', 'Den', 'light.d1', 'light.d2'), room('hall', 'Hall', 'light.h1')]
const flat = groups => groups.map(f => [f.id, ...f.rooms.map(r => [r.id, ...r.lights])])

test('without an order the page is as it always was', () => { assert.deepEqual(arranged(rooms, reg, null), byFloor(rooms, reg)); assert.deepEqual(flat(arranged(rooms, reg, tidy({}))), flat(byFloor(rooms, reg))) })
test('floors, rooms and lights follow the order, and what is new comes last', () => {
  const order = tidy({ floors: ['f2'], rooms: ['hall'], lights: ['light.d2'] })
  assert.deepEqual(flat(arranged(rooms, reg, order)), [['f2', ['bed', 'light.b1']], ['f1', ['hall', 'light.h1'], ['den', 'light.d2', 'light.d1']]])
})
test('a light can be shown in another room, and its own room takes it back', () => {
  const order = putIn(orderOf(byFloor(rooms, reg), null), 'light.h1', 'den', homeOf(rooms, 'light.h1'))
  assert.deepEqual(flat(arranged(rooms, reg, order)), [['f1', ['den', 'light.d1', 'light.d2', 'light.h1']], ['f2', ['bed', 'light.b1']]])
  assert.deepEqual(rooms[2].lights, ['light.h1'])
  const back = putIn(order, 'light.h1', 'hall', 'hall'); assert.deepEqual(back.moved, {}); assert.equal(flat(arranged(rooms, reg, back))[0].length, 3)
})
test('a light returns to its own room when the other one is gone', () => { assert.deepEqual(flat(arranged(rooms, reg, tidy({ moved: { 'light.h1': 'gone' } }))), flat(byFloor(rooms, reg))) })
test('no light is lost or shown twice', () => {
  const order = tidy({ rooms: ['den', 'den', 'gone'], lights: ['light.h1', 'light.h1', 'light.gone'], moved: { 'light.b1': 'hall', 'light.gone': 'den' } })
  assert.deepEqual(arranged(rooms, reg, order).flatMap(f => f.rooms.flatMap(r => r.lights)).sort(), ['light.b1', 'light.d1', 'light.d2', 'light.h1'])
})
test('what is out of sight keeps its place in the order', () => {
  const order = orderOf([{ id: 'f1', rooms: [room('den', 'Den', 'light.d1')] }], tidy({ floors: ['f2', 'f1'], rooms: ['hall', 'den'], lights: ['light.h1'], moved: { 'light.h1': 'den' } }))
  assert.deepEqual(order, { floors: ['f1', 'f2'], rooms: ['den', 'hall'], lights: ['light.d1', 'light.h1'], moved: { 'light.h1': 'den' } })
})
test('anything damaged counts as the usual order', () => {
  for (const v of [null, undefined, 7, 'x', [], {}, { rooms: 'den' }, { moved: [] }, { lights: [3, null] }]) assert.equal(tidy(v), null)
  assert.deepEqual(tidy({ rooms: ['den', 4, 'den'], moved: { 'light.a': 5, 'light.b': '' } }), { floors: [], rooms: ['den'], lights: [], moved: { 'light.b': '' } })
})

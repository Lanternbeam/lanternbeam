import test from 'node:test'
import assert from 'node:assert/strict'
import { WALKS, doorsInto, noteDoor, sensorsOf, stepsIn, walksFor } from '../public/steps.js'
import { noteMotion } from '../public/dashboard.js'

const st = (id, state, attributes = {}) => ({ entity_id: id, state, attributes })
const AFTER = 29000
const both = [{ id: 'binary_sensor.m' }, { id: 'event.c' }]

test('someone walks while there is motion and stops within 30 seconds after it', () => {
  const seen = new Map(), on = { 'binary_sensor.m': st('binary_sensor.m', 'on'), 'event.c': st('event.c', 'unknown') }
  assert.equal(walksFor(both, seen, on, 30, 0), 0)
  noteMotion(seen, 'binary_sensor.m', on['binary_sensor.m'], 1000); assert.equal(walksFor(both, seen, on, 30, 900000), Infinity, 'for as long as it lasts')
  const off = { ...on, 'binary_sensor.m': st('binary_sensor.m', 'off') }; noteMotion(seen, 'binary_sensor.m', off['binary_sensor.m'], 900000)
  assert.equal(walksFor(both, seen, off, 30, 900000), AFTER); assert.ok(AFTER < 30000); assert.equal(walksFor(both, seen, off, 30, 900000 + AFTER), 0)
})

test('a camera counts from the moment it saw something, and does not end the motion of a sensor', () => {
  const at = Date.parse('2026-01-01T10:00:00Z'), seen = new Map(), states = { 'binary_sensor.m': st('binary_sensor.m', 'off'), 'event.c': st('event.c', '2026-01-01T10:00:00Z', { device_class: 'motion', event_type: 'camera_person' }) }
  noteMotion(seen, 'event.c', states['event.c'], at + 4000)
  assert.equal(walksFor(both, seen, states, 30, at + 4000), AFTER - 4000); assert.equal(walksFor(both, seen, states, 30, at + 60000), 0)
  noteMotion(seen, 'binary_sensor.m', st('binary_sensor.m', 'on'), at - 60000); assert.equal(walksFor(both, seen, states, 30, at + 60000), Infinity)
  assert.equal(walksFor(both, seen, { ...states, 'binary_sensor.m': st('binary_sensor.m', 'unavailable') }, 30, at + 60000), 0, 'a sensor that is gone does not keep walking')
})

test('the steps stay in the room, go all the way around and use both feet', () => {
  for (const [parts, ratio] of [[[[.2, .3, .3, .2]], .78], [[[.1, .1, .02, .3]], 1.5], [[[.4, .5, .15, .02], [0, 0, .01, .01]], .78], [[[0, 0, 1, 1]], 2], [[[.5, .5, .012, .012]], 1]]) for (const seed of [0, 1, 2.5]) {
    const { long, steps } = stepsIn(parts, ratio, seed), [x, y, w, h] = parts[0]
    assert.ok(long > 0 && steps.length >= 8 && steps.length <= 40 && steps.length % 2 === 0)
    for (const s of steps) assert.ok(s.at[0] >= x && s.at[0] <= x + w && s.at[1] >= y && s.at[1] <= y + h, `${s.at} in ${parts[0]}`)
    assert.equal(steps.filter(s => s.left).length, steps.length / 2)
    assert.ok(steps.some(s => s.at[0] < x + w / 2) && steps.some(s => s.at[0] > x + w / 2))
  }
})

test('every new report starts the time again, for as long as was chosen', () => {
  const at = n => new Date(1767261600000 + n * 1000).toISOString(), ms = n => 1767261600000 + n * 1000, seen = new Map(), cam = [{ id: 'event.c' }]
  const report = n => { const s = st('event.c', at(n), { device_class: 'motion', event_type: 'camera_motion' }); noteMotion(seen, 'event.c', s, ms(n)); return { 'event.c': s } }
  for (const seconds of WALKS) {
    seen.clear(); let states = report(0)
    assert.ok(walksFor(cam, seen, states, seconds, ms(seconds - 2)) > 0); assert.equal(walksFor(cam, seen, states, seconds, ms(seconds)), 0)
    states = report(seconds - 2); assert.ok(walksFor(cam, seen, states, seconds, ms(seconds + 1)) > 0, 'still walking after the first time is over')
    states = report(100); assert.ok(walksFor(cam, seen, states, seconds, ms(101)) > 0, 'and again after a pause')
  }
})

test('a camera is known by its motion events, and other devices only by themselves', () => {
  const reg = { entities: [['camera.a', 'a'], ['event.a', 'a'], ['binary_sensor.b', 'b'], ['light.b', 'b'], ['camera.x', null], ['event.x', null]].map(([entity_id, device_id]) => ({ entity_id, device_id })) }, sensors = ['event.a', 'binary_sensor.b', 'event.x'].map(id => ({ id })), of = (id, kind) => sensorsOf({ id, kind }, sensors, reg).map(s => s.id)
  assert.deepEqual(of('camera.a', 'camera'), ['event.a']); assert.deepEqual(of('binary_sensor.b', 'motion'), ['binary_sensor.b']); assert.deepEqual(of('light.b', 'light'), []); assert.deepEqual(of('camera.x', 'camera'), [])
})

test('a door counts when it opens or closes, not while it stays open', () => {
  const T = 1767261600000, seen = new Map(), id = 'binary_sensor.d', door = (state, at, more = {}) => ({ ...st(id, state, { device_class: 'door', ...more }), last_changed: new Date(at).toISOString() })
  const left = (s, now) => walksFor([{ id }], seen, { [id]: s }, 10, now)
  let s = door('on', T - 1000); noteDoor(seen, id, s, T); assert.equal(left(s, T), 0, 'open when the page opens')
  s = door('off', T + 5000); noteDoor(seen, id, s, T + 5100); assert.ok(left(s, T + 5100) > 0); assert.equal(left(s, T + 15000), 0)
  s = door('on', T + 60000); noteDoor(seen, id, s, T + 60000); assert.ok(left(s, T + 60000) > 0); assert.equal(left(s, T + 70000), 0, 'left open')
  s = door('on', T + 60000, { battery: 9 }); noteDoor(seen, id, s, T + 80000); assert.equal(left(s, T + 80000), 0, 'another detail changed')
  const gone = door('unavailable', T + 90000); noteDoor(seen, id, gone, T + 90000); s = door('on', T + 95000); noteDoor(seen, id, s, T + 95000); assert.equal(left(s, T + 95000), 0, 'the sensor came back')
  s = door('off', T + 100000); noteDoor(seen, id, s, T + 400000); assert.equal(left(s, T + 400000), 0, 'heard long after')
  noteDoor(seen, 'binary_sensor.w', st('binary_sensor.w', 'on', { device_class: 'window' }), T); assert.equal(seen.has('binary_sensor.w'), false)
})

test('a door brings footprints to its own room, or to the one that was chosen', () => {
  const doors = [{ id: 'binary_sensor.back', room: 'kitchen' }, { id: 'binary_sensor.front', room: 'hall' }, { id: 'binary_sensor.shed', room: 'garage' }], chosen = { 'binary_sensor.back': 'porch', 'binary_sensor.shed': '' }, into = a => doorsInto(a, doors, chosen).map(d => d.id)
  assert.deepEqual(into('porch'), ['binary_sensor.back']); assert.deepEqual(into('kitchen'), []); assert.deepEqual(into('hall'), ['binary_sensor.front']); assert.deepEqual(into('garage'), [])
})

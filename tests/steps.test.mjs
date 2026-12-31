import test from 'node:test'
import assert from 'node:assert/strict'
import { AFTER, stepsIn, walksFor } from '../public/steps.js'
import { noteMotion } from '../public/dashboard.js'

const st = (id, state, attributes = {}) => ({ entity_id: id, state, attributes })
const both = [{ id: 'binary_sensor.m' }, { id: 'event.c' }]

test('someone walks while there is motion and stops within 30 seconds after it', () => {
  const seen = new Map(), on = { 'binary_sensor.m': st('binary_sensor.m', 'on'), 'event.c': st('event.c', 'unknown') }
  assert.equal(walksFor(both, seen, on, 0), 0)
  noteMotion(seen, 'binary_sensor.m', on['binary_sensor.m'], 1000); assert.equal(walksFor(both, seen, on, 900000), Infinity, 'for as long as it lasts')
  const off = { ...on, 'binary_sensor.m': st('binary_sensor.m', 'off') }; noteMotion(seen, 'binary_sensor.m', off['binary_sensor.m'], 900000)
  assert.equal(walksFor(both, seen, off, 900000), AFTER); assert.ok(AFTER < 30000); assert.equal(walksFor(both, seen, off, 900000 + AFTER), 0)
})

test('a camera counts from the moment it saw something, and does not end the motion of a sensor', () => {
  const at = Date.parse('2026-01-01T10:00:00Z'), seen = new Map(), states = { 'binary_sensor.m': st('binary_sensor.m', 'off'), 'event.c': st('event.c', '2026-01-01T10:00:00Z', { device_class: 'motion', event_type: 'camera_person' }) }
  noteMotion(seen, 'event.c', states['event.c'], at + 4000)
  assert.equal(walksFor(both, seen, states, at + 4000), AFTER - 4000); assert.equal(walksFor(both, seen, states, at + 60000), 0)
  noteMotion(seen, 'binary_sensor.m', st('binary_sensor.m', 'on'), at - 60000); assert.equal(walksFor(both, seen, states, at + 60000), Infinity)
  assert.equal(walksFor(both, seen, { ...states, 'binary_sensor.m': st('binary_sensor.m', 'unavailable') }, at + 60000), 0, 'a sensor that is gone does not keep walking')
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

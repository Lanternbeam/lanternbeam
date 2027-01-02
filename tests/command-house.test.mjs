import test from 'node:test'
import assert from 'node:assert/strict'
import * as h from '../public/command/house.js'
import { registry, states as S } from './practice/home.mjs'

const reg = { areas: registry.area, devices: registry.device, entities: registry.entity, floors: registry.floor, unit: '°F' }, copy = () => structuredClone(S), kit = h.survey(S, reg)

test('the panels show what the home says', () => {
  assert.deepEqual(h.lightsNow(kit, S), { on: 6, known: 10, count: 10 }); assert.equal(h.locksNow(kit, S).open.length, 0); assert.equal(h.doorsNow(kit, S).count, 3)
  const c = h.climateNow(kit, S, '°F'); assert.equal(c.kind, 'rooms'); assert.equal(c.rooms, 4, 'the outdoor sensor is left out'); assert.ok(c.temp.value > 70 && c.temp.value < 75)
  const e = h.energyNow(kit, S); assert.equal(e.made.toFixed(1), '5.8'); assert.equal(e.home.toFixed(1), '3.1')
  assert.deepEqual(h.printersNow(kit, S).map(p => [p.name, p.active, p.progress]), [['A1', true, 45], ['H2D', true, 78], ['P1P', false, 0]])
  assert.equal(h.weatherNow(kit, S, '°F').temp.value, 72); assert.equal(Math.round(h.weatherNow(kit, S, '°F').outside.value * 10), 635)
  assert.deepEqual(h.attention(kit, S), [])
})

test('what is not known is never shown as fine', () => {
  const s = copy(); for (const id of ['lock.front_door', 'binary_sensor.back', 'sensor.inv0', 'sensor.inv1', 'sensor.inv2', 'sensor.inv3', 'weather.home']) s[id].state = 'unavailable'
  assert.deepEqual(h.locksNow(kit, s), { count: 1, known: 0, open: [] }); assert.equal(h.doorsNow(kit, s).known, 2); assert.equal(h.energyNow(kit, s).made, null); assert.equal(h.weatherNow(kit, s, '°F'), null)
  assert.match(h.attention(kit, s)[0].text, /2 lock or door sensors are not responding/)
  const none = h.survey({}, { areas: [], devices: [], entities: [], floors: [] }); assert.equal(h.climateNow(none, {}), null); assert.equal(h.energyNow(none, {}), null); assert.equal(h.lightsNow(none, {}).known, 0)
})

test('an open door, an unlocked lock and a dead refrigerator come first', () => {
  const s = copy(); s['lock.front_door'].state = 'unlocked'; s['binary_sensor.back'].state = 'on'; s['switch.fridge_plug'].state = 'off'
  assert.deepEqual(h.attention(kit, s).map(a => a.text), ['Front Door is unlocked', 'Back Door is open', 'The refrigerator has no power'])
})

test('plugs that feed equipment have no plain switch in a room, where they could be pressed by mistake', () => {
  const can = kit.rooms.flatMap(r => r.controls); for (const id of ['switch.h2d_plug', 'switch.a1_plug', 'switch.fridge_plug', 'switch.guest_wifi']) assert.ok(!can.includes(id), id)
  assert.ok(kit.rooms.find(r => r.name === 'Workshop').plugs.includes('switch.h2d_plug'))
})

test('the greeting follows the clock', () => { assert.equal(h.greeting('Alex Practice', new Date(2026, 0, 1, 9)), 'Good morning, Alex. How can I help?'); assert.equal(h.greeting('', new Date(2026, 0, 1, 20)), 'Good evening. How can I help?') })

test('the climate panel says what is inside and outside, and nothing it does not know', () => {
  const a = h.airNow(kit, S, '°F'); assert.ok(a.inside.value > 70); assert.equal(a.outside.value.toFixed(1), '63.5'); assert.equal(a.damp, null)
  assert.deepEqual(h.airNow(h.survey({}, { areas: [], devices: [], entities: [], floors: [] }), {}), { inside: null, outside: null, damp: null })
})

test('equipment that is turned off is listed with its room', () => {
  const at = off => h.survey(S, reg, { off }).rooms.find(r => r.name === 'Workshop'), all = r => [...r.controls, ...r.readings, ...r.more]
  assert.ok(!all(at([])).some(id => id.startsWith('sensor.h2d_print'))); assert.ok(all(at(['bambu'])).some(id => id.startsWith('sensor.h2d_print')))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { ago, airNow, buildDoors, buildMotion, camerasNow, motionNow, noteMotion, readMotion, splitTemps } from '../public/dashboard.js'
import { colorsFor, withColors } from '../public/model.js'
import { asReadings } from '../public/people.js'

const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes: { friendly_name: entity_id, ...attributes } })
const map = list => Object.fromEntries(list.map(s => [s.entity_id, s]))
const ent = (entity_id, area_id, more = {}) => ({ entity_id, area_id, device_id: null, hidden_by: null, disabled_by: null, entity_category: null, ...more })
const MOTION = { device_class: 'motion' }, NOW = Date.parse('2026-12-29T21:00:00Z'), min = n => NOW - n * 60000, iso = n => new Date(min(n)).toISOString()
const reg = {
  areas: [{ area_id: 'hall', name: 'Hall' }, { area_id: 'drive', name: 'Drive' }, { area_id: 'den', name: 'Den' }], devices: [],
  entities: [ent('binary_sensor.hall', 'hall'), ent('event.drive', 'drive'), ent('event.bell', 'drive'), ent('binary_sensor.den', 'den'), ent('binary_sensor.in_bed', 'den', { platform: 'sleepiq' })],
}
const home = (hall = 'off', drive = iso(40), type = 'camera_motion') => map([st('binary_sensor.hall', hall, MOTION), st('event.drive', drive, { ...MOTION, event_type: type }), st('event.bell', 'unknown', { device_class: 'doorbell' }), st('binary_sensor.den', 'unavailable', MOTION), st('binary_sensor.in_bed', 'on', { device_class: 'occupancy' })])

test('motion sensors, cameras and doorbells are found, beds are not', () => {
  assert.deepEqual(buildMotion(home(), reg).map(s => s.id), ['binary_sensor.hall', 'event.drive', 'event.bell', 'binary_sensor.den'])
})

test('a sensor that is off is not taken for motion after a restart', () => {
  const seen = new Map(), states = home()
  for (const [id, s] of Object.entries(states)) noteMotion(seen, id, s, NOW)
  const now = motionNow(buildMotion(states, reg), seen, states, NOW)
  assert.deepEqual(now.recent, []); assert.deepEqual(now.quiet.map(r => r.name), ['Hall', 'Drive']); assert.deepEqual(now.silent.map(r => r.name), ['Den'])
})

test('live motion, its end, people and sounds', () => {
  const seen = new Map(), sensors = buildMotion(home(), reg), line = states => motionNow(sensors, seen, states, NOW).recent.map(r => [r.name, r.what, r.on, ago(r.at, NOW)])
  noteMotion(seen, 'binary_sensor.hall', home('on')['binary_sensor.hall'], min(5)); assert.deepEqual(line(home('on')), [['Hall', 'Motion', true, '5 min ago']])
  noteMotion(seen, 'binary_sensor.hall', home('off')['binary_sensor.hall'], min(4)); assert.deepEqual(line(home()), [['Hall', 'Motion', false, '4 min ago']])
  const person = home('off', iso(2), 'camera_person'); noteMotion(seen, 'event.drive', person['event.drive'], NOW)
  assert.deepEqual(line(person), [['Drive', 'Person', false, '2 min ago'], ['Hall', 'Motion', false, '4 min ago']])
  noteMotion(seen, 'event.drive', home('off', iso(0), 'camera_sound')['event.drive'], NOW); assert.equal(line(person)[0][3], '2 min ago')
})

test('motion from before the page opened comes from the history, and older than 15 minutes is left out', () => {
  const seen = new Map(), states = home(), sensors = buildMotion(states, reg), row = (s, n, a) => ({ s, a, lu: min(n) / 1000 })
  readMotion(seen, { 'binary_sensor.hall': [row('off', 15), row('on', 9), row('off', 8), row('unavailable', 6), row('off', 5)], 'event.drive': [row(iso(40), 15, { event_type: 'camera_motion' }), row(iso(3), 3, { event_type: 'camera_person' }), row(iso(1), 1, { event_type: 'camera_sound' })] }, NOW)
  assert.deepEqual(motionNow(sensors, seen, states, NOW).recent.map(r => [r.name, r.what, ago(r.at, NOW)]), [['Drive', 'Person', '3 min ago'], ['Hall', 'Motion', '8 min ago']])
  assert.deepEqual(motionNow(sensors, seen, states, NOW + 600000).recent.map(r => r.name), ['Drive'])
})

test('outdoor and indoor temperatures', () => {
  const temps = { rooms: [{ id: 'k', name: 'Kitchen', items: [{ id: 'sensor.k', name: 'Wall' }, { id: 'sensor.freezer', name: 'Freezer' }] }, { id: 'f', name: 'Front Door', items: [{ id: 'sensor.f', name: 'Yard' }, { id: 'sensor.wet', name: 'Damp', damp: true }] }, { id: 'weather', name: 'Outside', items: [{ id: 'weather.home', name: 'Weather report' }] }] }
  const { out, inside } = splitTemps(temps, ['sensor.freezer'])
  assert.deepEqual([out.map(t => t.label), inside.map(t => t.label)], [['Front Door'], ['Kitchen']])
  assert.deepEqual(splitTemps({ rooms: temps.rooms.filter(r => r.id !== 'f') }).out.map(t => t.label), ['Weather report'])
})

test('locks and doors without the refrigerator', () => {
  const states = map([st('lock.front', 'locked'), st('binary_sensor.door', 'off', { device_class: 'door' }), st('binary_sensor.fridge', 'off', { device_class: 'door' })])
  assert.deepEqual(buildDoors(states, { entities: [] }, ['binary_sensor.fridge']), { locks: ['lock.front'], doors: ['binary_sensor.door'] })
})

test('colors are offered only by lights that have them', () => {
  const light = (modes, more = {}) => st('light.a', 'on', { supported_color_modes: modes, min_color_temp_kelvin: 2900, max_color_temp_kelvin: 6993, brightness: 128, ...more }), names = s => colorsFor(s)[0]?.options.map(o => o.name)
  assert.equal(names(light(['brightness'])), undefined); assert.equal(names({ ...light(['xy']), state: 'off' }), undefined)
  assert.deepEqual(names(light(['color_temp'])), ['Warm white', 'Neutral white', 'Cool white']); assert.equal(colorsFor(light(['color_temp']))[0].options[0].data.color_temp_kelvin, 2900)
  const hue = light(['color_temp', 'xy'], { color_mode: 'xy', hs_color: [358, 96] }), [c] = colorsFor(hue)
  assert.equal(c.options.length, 8); assert.equal(c.options[c.value].name, 'Red'); assert.deepEqual(c.options[c.value].data, { rgb_color: [255, 0, 0] })
  const warm = colorsFor(light(['color_temp', 'xy'], { color_mode: 'color_temp', color_temp_kelvin: 2890, hs_color: [28, 60] }))[0]; assert.equal(warm.options[warm.value].name, 'Warm white')
  assert.deepEqual(asReadings(withColors(hue)).map(x => x.text), ['On', 'Brightness 50%', 'Red'])
  assert.deepEqual(withColors(st('switch.a', 'on')).map(x => x.kind), ['toggle'])
})

test('a camera is shown only when it saw motion itself in the last 10 minutes', () => {
  const cam = (n, more) => [ent(`camera.${n}`, 'den', { device_id: n, ...more }), ent(`event.${n}`, 'den', { device_id: n })], r = { entities: [...cam('a'), ...cam('b'), ...cam('c'), ...cam('d', { hidden_by: 'user' }), ent('camera.e', 'den', { device_id: 'e' }), ent('binary_sensor.e', 'den', { device_id: 'e' })] }
  const states = map(['a', 'b', 'c', 'd', 'e'].map(n => st(`camera.${n}`, 'streaming'))), at = (n, what = 'Motion') => ({ at: min(n), what, on: false })
  const seen = new Map([['event.a', at(9)], ['event.b', at(1, 'Person')], ['event.c', at(11)], ['event.d', at(1)], ['binary_sensor.e', at(1)]])
  assert.deepEqual(camerasNow(states, r, seen, NOW).map(c => [c.id, c.what]), [['camera.b', 'Person'], ['camera.a', 'Motion']])
  assert.deepEqual(camerasNow(states, r, seen, NOW + 5 * 60000).map(c => c.id), ['camera.b'])
})

test('the header has the outdoor sensor that answers and the weather report', () => {
  const temps = { rooms: [{ id: 'f', name: 'Front', items: [{ id: 'sensor.old', name: 'Old' }, { id: 'sensor.yard', name: 'Yard' }] }, { id: 'k', name: 'Kitchen', items: [{ id: 'sensor.k', name: 'K' }] }, { id: 'weather', name: 'Outside', items: [{ id: 'weather.home', name: 'Weather report' }] }] }
  const states = name => map([st('sensor.old', 'unavailable'), st('sensor.yard', '57'), st('weather.home', 'sunny', { friendly_name: name })]), read = s => s.state !== 'unavailable'
  assert.deepEqual(airNow(temps, states('Home'), read), [{ id: 'sensor.yard', label: 'Outside' }, { id: 'weather.home', label: 'Weather' }])
  assert.equal(airNow(temps, states('Forecast Springfield'), read)[1].label, 'Springfield')
  assert.deepEqual(airNow({ rooms: [temps.rooms[1]] }, states('Home'), read), [])
})

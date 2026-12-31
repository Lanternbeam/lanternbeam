import test from 'node:test'
import assert from 'node:assert/strict'
import { buildFridge, fridgeNow } from '../public/fridge.js'

const st = (entity_id, state, friendly_name, more = {}) => ({ entity_id, state, attributes: { friendly_name, ...more } })
const map = list => Object.fromEntries(list.map(s => [s.entity_id, s]))
const ent = (entity_id, device_id, more = {}) => ({ entity_id, device_id, hidden_by: null, disabled_by: null, entity_category: null, ...more })
const W = { device_class: 'power', unit_of_measurement: 'W' }, F = { device_class: 'temperature', unit_of_measurement: '°F' }, DOOR = { device_class: 'door' }
// The refrigerator also has switches and a power reading of its own.
const reg = {
  devices: [{ id: 'unit', name: 'Refrigerator' }, { id: 'plug', name: 'shellyplugusg4-1', name_by_user: 'Refrigerator power' }, { id: 'other', name: 'H3C Power' }],
  entities: [ent('switch.ice', 'unit'), ent('switch.cool', 'unit'), ent('sensor.unit_power', 'unit'), ent('sensor.cold', 'unit'), ent('sensor.freezer', 'unit'), ent('binary_sensor.door', 'unit'), ent('switch.plug', 'plug'), ent('sensor.watts', 'plug'), ent('binary_sensor.hot', 'plug', { entity_category: 'diagnostic' }), ent('switch.h3c', 'other'), ent('sensor.h3c', 'other')],
}
const home = (plug = 'on', watts = '132.3', more = []) => map([st('switch.ice', 'off', 'Refrigerator Cubed ice'), st('switch.cool', 'on', 'Refrigerator Power cool'), st('sensor.unit_power', '139', 'Refrigerator Power', W), st('sensor.cold', '31', 'Refrigerator Fridge temperature', F), st('sensor.freezer', '-10', 'Refrigerator Freezer temperature', F), st('binary_sensor.door', 'off', 'Refrigerator Fridge door', DOOR), st('switch.plug', plug, 'Refrigerator power'), st('sensor.watts', watts, 'Refrigerator power Power', W), st('binary_sensor.hot', 'off', 'Refrigerator power Overheating'), st('switch.h3c', 'on', 'H3C Power'), st('sensor.h3c', '9', 'H3C Power Power', W), ...more])
const now = states => fridgeNow(buildFridge(states, reg), states)

test('the plug is told apart from the refrigerator', () => {
  const f = buildFridge(home(), reg)
  assert.equal(f.plug, 'switch.plug'); assert.equal(f.power, 'sensor.watts'); assert.equal(f.device, 'plug'); assert.deepEqual(f.temps, ['sensor.cold', 'sensor.freezer'])
  assert.equal(buildFridge(home(), { devices: [], entities: [] }), null)
})

test('each way of losing power is named', () => {
  assert.deepEqual([now(home()).ok, now(home()).title, now(home()).note], [true, 'Has power', 'Using 132 W'])
  assert.deepEqual([now(home('off', '0')).ok, now(home('off', '0')).off, now(home('off', '0')).title], [false, true, 'Off'])
  assert.deepEqual([now(home('unavailable', 'unavailable')).ok, now(home('unavailable', 'unavailable')).title], [false, 'Plug not answering'])
  assert.deepEqual([now(home('on', '0')).ok, now(home('on', '0')).title], [false, 'Not using power'])
  assert.deepEqual([now(home('on', 'unknown')).ok, now(home('on', 'unknown')).note], [true, 'The plug is on.'])
})

test('temperatures, doors and the alert are shown', () => {
  assert.deepEqual(now(home()).temps, [{ label: 'Fridge', value: '31°F' }, { label: 'Freezer', value: '-10°F' }])
  assert.equal(now(home()).doors, 'Closed')
  assert.equal(now({ ...home(), 'binary_sensor.door': st('binary_sensor.door', 'on', 'Refrigerator Fridge door', DOOR) }).doors, 'Fridge door open')
  assert.equal(now({ ...home(), 'sensor.cold': st('sensor.cold', 'unavailable', 'Refrigerator Fridge temperature', F) }).temps[0].value, null)
  assert.match(now(home()).alerts, /Not set up/)
  const alert = state => now(home('on', '100', [st('automation.f', state, 'Refrigerator power watch')])).alerts
  assert.equal(alert('on'), 'On'); assert.match(alert('off'), /Turned off/); assert.match(alert('unavailable'), /Not working/)
})

test('a plug with any name can be chosen, and a choice that is gone finds nothing', () => {
  const plain = { ...reg, devices: reg.devices.map(d => d.id === 'plug' ? { ...d, name_by_user: 'Outlet 4' } : d) }
  assert.equal(buildFridge(home(), plain), null)
  const f = buildFridge(home(), plain, 'switch.plug'); assert.equal(f.plug, 'switch.plug'); assert.deepEqual(f.temps, ['sensor.cold', 'sensor.freezer'])
  assert.equal(buildFridge(home(), reg, 'switch.gone'), null)
})

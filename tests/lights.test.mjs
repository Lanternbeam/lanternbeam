import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { buildRooms, isGroup, isLight, lightDomain, litLights, roomSummary } from '../public/model.js'
import { buildLights, cardOf, toChange } from '../public/lights.js'
import { pressOf, thingsIn } from '../public/map.js'
import { asksFor } from '../public/pressed.js'
import { lightsNow, survey } from '../public/command/house.js'
import * as home from './practice/home.mjs'
import { SIDES } from '../public/galaxy/words.js'

const S = {}, reg = { areas: [{ area_id: 'porch', name: 'Porch', floor_id: null }, { area_id: 'shop', name: 'Shop', floor_id: null }], floors: [], devices: [{ id: 'plug' }, { id: 'maker', manufacturer: 'Bambu Lab' }], entities: [], unit: '°F' }
const add = (id, name, area_id, more = {}, attributes = {}) => { S[id] = { entity_id: id, state: 'on', attributes: { friendly_name: name, ...attributes } }; reg.entities.push({ entity_id: id, device_id: null, area_id, hidden_by: null, disabled_by: null, entity_category: null, ...more }) }
add('switch.porch', 'Porch Light', 'porch')
add('switch.sensor', 'Porch Light sensor enabled', 'porch')
add('switch.config', 'Ring light', 'porch', { entity_category: 'config' })
add('switch.hidden', 'Old lamp', 'porch', { hidden_by: 'user' })
add('switch.cabinet', 'Cabinet', 'shop', {}, { icon: 'mdi:lightbulb' })
add('switch.wall', 'Fan', 'shop', {}, { icon: 'mdi:light-switch' })
add('switch.meter', 'Bench light', 'shop', { device_id: 'plug' }); add('sensor.meter', 'Draw', 'shop', { device_id: 'plug' }, { device_class: 'power' })
add('switch.maker', 'Chamber light', 'shop', { device_id: 'maker' })
add('switch.net', 'Lights Wi-Fi', 'shop', { platform: 'unifi' })
add('light.shop', 'Ceiling', 'shop')

test('a wall switch that works a light is on the Lights page, also when its room has nothing else', () => {
  assert.deepEqual(buildLights(S, reg).rooms.map(r => [r.name, r.lights]), [['Porch', ['switch.porch']], ['Shop', ['switch.cabinet', 'light.shop']]])
})
test('the room, the map and the count agree about what is a light', () => {
  const rooms = buildRooms(S, reg), porch = rooms.find(r => r.id === 'porch'), shop = rooms.find(r => r.id === 'shop')
  assert.deepEqual(litLights(porch, S), ['switch.porch']); assert.equal(roomSummary(porch, S), '1 light on'); assert.equal(isLight(shop, 'switch.meter'), false)
  const thing = thingsIn(porch, S, reg, { printers: [], fridge: null }).find(t => t.id === 'switch.porch'); assert.equal(thing.kind, 'light')
  assert.equal(pressOf(thing, S).control.domain, 'switch', 'the press still goes to the switch')
  assert.deepEqual(lightsNow(survey(S, reg), S), { on: 3, known: 3, count: 3 })
})
test('a list with a switch in it goes through the service that reaches both', () => {
  assert.equal(lightDomain(['light.a', 'light.b']), 'light'); assert.equal(lightDomain(['light.a', 'switch.b']), 'homeassistant'); assert.equal(lightDomain('light.a'), 'light')
  assert.equal(asksFor({ domain: 'homeassistant' }, 'turn_off'), 'off')
})
test('Lights has a tab in every look', async () => {
  for (const s of Object.values(SIDES)) assert.ok(s.tabs.some(t => t[0] === 'lights' && t[3] === 'Lights'))
  for (const f of ['command/jarvis.js', 'wizard/skin.js', 'lantern/skin.js']) assert.match(await readFile(new URL('../public/' + f, import.meta.url), 'utf8'), /\['lights', '/)
})

test('an in-wall switch of Insteon is a light by what it is, unless its name or icon says otherwise', () => {
  const S2 = {}, reg2 = { areas: [{ area_id: 'k', name: 'Kitchen' }], floors: [], devices: [{ id: 'wall', model: '2477S (0x02, 0x2a)' }, { id: 'plug', model: '2635-222 (0x02, 0x37)' }], entities: [] }
  const put = (id, name, device_id, platform = 'insteon', attributes = {}) => { S2[id] = { entity_id: id, state: 'off', attributes: { friendly_name: name, ...attributes } }; reg2.entities.push({ entity_id: id, device_id, area_id: 'k', platform }) }
  put('switch.cabinet', 'Kitchen Cabinet', 'wall'); put('switch.fan', 'Kitchen Fan', 'wall'); put('switch.own', 'Kitchen Sink', 'wall', 'insteon', { icon: 'mdi:water' }); put('switch.plug', 'Kitchen Toaster', 'plug'); put('switch.other', 'Kitchen Thing', 'wall', 'demo')
  assert.deepEqual(buildLights(S2, reg2).rooms.map(r => r.lights), [['switch.cabinet']])
})
test('Lights and Devices show the same lights in every room', () => {
  const lists = rooms => Object.fromEntries(rooms.filter(([, l]) => l.length).map(([id, l]) => [id, l.sort()]))
  for (const [s, r] of [[S, reg], [home.states, { areas: home.registry.area, devices: home.registry.device, entities: home.registry.entity, floors: home.registry.floor }]]) assert.deepEqual(lists(buildRooms(s, r).map(x => [x.id, x.controls.filter(id => isLight(x, id) && !isGroup(s[id], s))])), lists(buildLights(s, r).rooms.map(x => [x.id, [...x.lights].filter(id => r.entities.find(e => e.entity_id === id)?.platform !== 'sleepiq')])))
})
test('the lights on network equipment are never switched', () => {
  const net = { ...S, 'light.ap': { entity_id: 'light.ap', state: 'off', attributes: { friendly_name: 'AP LED' } } }, with_ = { ...reg, entities: [...reg.entities, { entity_id: 'light.ap', device_id: null, area_id: 'shop', hidden_by: null, entity_category: null, platform: 'unifi' }] }
  assert.ok(!buildLights(net, with_).rooms.flatMap(r => r.lights).includes('light.ap'))
})
test('all on and all off only reach the lights that have to change and respond', () => {
  const s = { a: { state: 'on' }, b: { state: 'off' }, c: { state: 'unavailable' } }, ids = ['a', 'b', 'c', 'gone']
  assert.deepEqual(toChange(ids, s, 'on'), ['b']); assert.deepEqual(toChange(ids, s, 'off'), ['a'])
})
test('on the Devices page only the single lights close: the room\'s own light and the other devices stay', () => {
  const lights = { rooms: [{ id: 'den', lights: ['light.a', 'switch.lamp'], group: 'light.den' }] }, ids = ['light.a', 'light.den', 'light.zone', 'switch.lamp', 'switch.fan']
  assert.deepEqual(cardOf(ids, 'den', lights), { lights: ['light.a', 'switch.lamp'], group: 'light.den', rest: ['light.zone', 'switch.fan'] })
  assert.deepEqual(cardOf(['fan.x'], 'attic', lights), { lights: [], group: null, rest: ['fan.x'] })
})

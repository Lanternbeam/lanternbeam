import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { promptFor3d, roomsFor, SMALLEST } from '../public/maphelp.js'
import { unpacked } from '../public/house3d.js'
import { checkedHouse, STUFF } from '../src/house.mjs'
import { registry, states } from './practice/home.mjs'

const reg = { areas: registry.area, devices: registry.device, entities: registry.entity, floors: registry.floor }, kit = { printers: [], fridge: null }
const rooms = [{ id: 'living', name: 'Living Room', controls: ['light.living_room_lamp'], readings: [], cameras: [] }]
test('the example in the text and the one in the guide are files the page takes', async () => {
  const text = JSON.stringify(SMALLEST), example = await readFile(new URL('../examples/practice-3d-map.json', import.meta.url), 'utf8')
  assert.ok(checkedHouse(unpacked(text))); assert.ok(checkedHouse(unpacked(example))); assert.ok(promptFor3d([]).includes(text))
  assert.deepEqual([...new Set(SMALLEST.house.parts.map(p => p[0]))].sort(), ['block', 'box', 'floor', 'mat', 'post', 'rail', 'wall'])
})
test('the text and the guide name every surface, part and opening', async () => {
  const guide = await readFile(new URL('../docs/3d-map.md', import.meta.url), 'utf8')
  for (const [where, words] of [['text', promptFor3d([])], ['guide', guide]]) {
    for (const s of STUFF) assert.match(words, new RegExp(`\\b${s}\\b`), `${s} in the ${where}`)
    for (const k of ['floor', 'wall', 'box', 'post', 'block', 'mat', 'rail', 'gap', 'window', 'high', 'door', 'white']) assert.match(words, new RegExp(`\\b${k}\\b`), `${k} in the ${where}`)
  }
})
test('the text has every room with its id, and the devices only when they are wanted', () => {
  const all = roomsFor(rooms, states, reg, kit, null); assert.equal(all.length, registry.area.length)
  const long = promptFor3d(all), short = promptFor3d(all, false)
  for (const a of registry.area) assert.ok(short.includes(`- ${a.name}: ${a.area_id}`)); assert.ok(long.includes(': light.living_room_lamp')); assert.ok(!short.includes('light.living_room_lamp'))
  const hidden = roomsFor(rooms, states, reg, kit, { show: { 'light.living_room_lamp': false } }); assert.ok(!promptFor3d(hidden).includes('light.living_room_lamp'))
})

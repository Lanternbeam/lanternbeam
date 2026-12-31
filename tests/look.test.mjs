import test from 'node:test'
import assert from 'node:assert/strict'
import { address, fits, NAME, nameFrom, wants } from '../public/look.js'
import { stationOf } from '../public/command/station.js'

const store = look => ({ getItem: () => look }), tablet = { width: 768, height: 1024 }, phone = { width: 932, height: 430 }
test('Original is what everyone starts with, and phones always get it', () => {
  assert.equal(wants(store(null), tablet), false); assert.equal(wants(store('nonsense'), tablet), false); assert.equal(wants(store('command'), tablet), true); assert.equal(wants(store('command'), phone), false); assert.equal(fits(phone), false)
  assert.equal(address('command'), '/command/'); assert.equal(address('original'), '/')
})
test('the custom folder can rename the second look or leave it out', () => {
  assert.equal(nameFrom(null), NAME); assert.equal(nameFrom({ tabs: [] }), NAME); assert.equal(nameFrom({ command: { name: ' Bridge ' } }), 'Bridge'); assert.equal(nameFrom({ command: { name: 7 } }), NAME); assert.equal(nameFrom({ command: false }), null)
})

test('a floor becomes a station around its own rooms', () => {
  const floor = { ratio: 1.5, rooms: [{ area: 'a', parts: [[.1, .2, .3, .4]] }, { area: 'b', parts: [[.4, .2, .4, .4]] }] }, s = stationOf(floor, true)
  assert.deepEqual(s.rooms, [[150, 200, 450, 400], [600, 200, 600, 400]]); assert.deepEqual(s.middle, [675, 400]); assert.equal(s.wings.length, 16)
  for (const [x, , w] of s.wings) assert.ok(x + w < 150 - 42 || x > 1200 + 42, 'the wings stay clear of the hull')
  assert.equal(stationOf(floor).wings.length, 0, 'no wings without solar'); assert.deepEqual(stationOf(floor).stars, s.stars)
})
test('a floor without rooms still has a deck', () => assert.equal(stationOf({ ratio: 1, rooms: [] }).rooms.length, 1))

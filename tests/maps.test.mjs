import test from 'node:test'
import assert from 'node:assert/strict'
import { allows, isMap, MAPS, mapsHere, mapToOpen } from '../public/maps.js'
import { DEFAULTS, withDefaults } from '../public/settings.js'
import { checked } from '../src/settings.mjs'

const both = { map: true, map3d: true }, plan = { map: true, map3d: false }, solid = { map: false, map3d: true }
test('Settings decides which maps there are, and both is the start', () => {
  assert.deepEqual(mapsHere('both', both, false), ['map', 'map3d']); assert.deepEqual(mapsHere('flat', both, false), ['map']); assert.deepEqual(mapsHere('3d', both, false), ['map3d'])
  assert.deepEqual(mapsHere(withDefaults({ name: 'Saved before this choice' }).maps, both, false), ['map', 'map3d'])
  assert.ok(isMap('map3d') && !isMap('dash') && !allows('both', 'dash'))
})
test('a map that is not there yet shows to administrators only', () => {
  assert.deepEqual(mapsHere('both', plan, false), ['map']); assert.deepEqual(mapsHere('3d', plan, false), []); assert.deepEqual(mapsHere('3d', plan, true), ['map3d']); assert.deepEqual(mapsHere('both', plan, true), ['map', 'map3d'])
})
test('the tab opens the map used last, or else one that exists', () => {
  const open = (choice, there, last, admin = true) => mapToOpen(mapsHere(choice, there, admin), there, last)
  assert.equal(open('both', both, 'map3d'), 'map3d'); assert.equal(open('both', both), 'map'); assert.equal(open('both', solid), 'map3d'); assert.equal(open('flat', both, 'map3d'), 'map'); assert.equal(open('both', { map: false, map3d: false }), 'map'); assert.equal(open('3d', plan, 'map', false), null)
})
test('the choice is checked before it is kept, and may be missing', () => {
  for (const [maps] of MAPS) assert.equal(checked({ ...DEFAULTS, maps }).maps, maps)
  const { maps, ...older } = DEFAULTS; assert.equal(checked(older).maps, maps); for (const bad of ['none', '', null, 3, ['flat']]) assert.equal(checked({ ...DEFAULTS, maps: bad }), null)
})

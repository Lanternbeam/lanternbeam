import test from 'node:test'
import assert from 'node:assert/strict'
import { hasNight, hasOwn, idsIn, keepLayout, layoutOf, setNight, setOwn, sunNow, swapped, tidyAll } from '../public/layouts.js'

const L = (...left) => ({ left, middle: [], right: [], off: [] }), left = (v, look, dark) => layoutOf(v, look, dark)?.left
test('every look has the same widgets until one is customized, and again after that ends', () => {
  let v = keepLayout(null, 'wizard', false, L('clock')); assert.deepEqual(left(v, 'original'), ['clock']); assert.deepEqual(v, L('clock'))
  v = setOwn(v, 'wizard', true); assert.ok(hasOwn(v, 'wizard') && !hasOwn(v, 'original')); assert.deepEqual(left(v, 'wizard'), ['clock'])
  v = keepLayout(v, 'wizard', false, L('todo')); assert.deepEqual(left(v, 'wizard'), ['todo']); assert.deepEqual(left(v, 'original'), ['clock'])
  v = keepLayout(v, 'original', false, L('bulbs')); assert.deepEqual(left(v, 'wizard'), ['todo']); assert.deepEqual(left(v, 'galaxy'), ['bulbs'])
  v = setOwn(v, 'wizard', false); assert.deepEqual(left(v, 'wizard'), ['bulbs']); assert.deepEqual(v, L('bulbs'))
})
test('a look can be customized before anything was chosen, and can go back to its usual places', () => {
  let v = setOwn(null, 'wizard', true); assert.ok(hasOwn(v, 'wizard')); assert.equal(layoutOf(v, 'wizard', false), null); assert.deepEqual(tidyAll(JSON.parse(JSON.stringify(v))), v)
  v = keepLayout(keepLayout(v, 'wizard', false, L('clock')), 'wizard', false, null); assert.equal(layoutOf(v, 'wizard', false), null); assert.ok(hasOwn(v, 'wizard')); assert.equal(setOwn(v, 'wizard', false), null)
  assert.equal(hasOwn(v, 'constructor'), false)
})
test('the night starts as the day, changes alone, and is for one look when that is customized', () => {
  let v = setNight(L('clock'), 'original', true); assert.deepEqual(left(v, 'original', true), ['clock'])
  v = keepLayout(v, 'original', true, L('night')); assert.deepEqual(left(v, 'wizard', true), ['night']); assert.deepEqual(left(v, 'wizard', false), ['clock'])
  v = keepLayout(v, 'original', false, L('todo')); assert.deepEqual(left(v, 'original', true), ['night'])
  v = setNight(setOwn(v, 'wizard', true), 'wizard', false); assert.deepEqual(left(v, 'wizard', true), ['todo']); assert.ok(hasNight(v, 'original') && !hasNight(v, 'wizard')); assert.deepEqual(left(v, 'original', true), ['night'])
  const usual = setNight(null, 'original', true); assert.ok(hasNight(usual, 'original')); assert.equal(layoutOf(usual, 'original', true), null); assert.ok(hasNight(keepLayout(usual, 'original', true, null), 'original'))
  assert.deepEqual(setNight(v, 'original', false).looks, v.looks)
})
test('what was kept by version 1.9.0 counts for every look, and damaged parts are left out', () => {
  const old = { ...L('clock'), quick: ['solar'] }; assert.deepEqual(tidyAll(old), old); for (const bad of [null, 4, [], {}, { looks: 3 }, { looks: { '<b>': {} } }]) assert.equal(tidyAll(bad), null)
  assert.deepEqual(tidyAll({ night: 'x', looks: { wizard: null, galaxy: { left: [4, 'clock'], night: { right: ['todo'] } } } }).looks, { galaxy: { ...L('clock'), night: { ...L(), right: ['todo'] } } })
})
test('a widget that gets another id is found in every arrangement', () => {
  const v = tidyAll({ ...L('mine-a'), quick: ['solar'], night: L('mine-a', 'b'), looks: { wizard: { ...L('c'), night: L('mine-a') }, galaxy: {} } }), now = swapped(v, 'mine-a', 'home-a')
  assert.deepEqual(idsIn(v).sort(), ['b', 'c', 'mine-a']); assert.ok(!JSON.stringify(now).includes('mine-a')); assert.equal(JSON.stringify(now).split('home-a').length, 4); assert.ok(hasOwn(now, 'galaxy')); assert.equal(swapped(null, 'a', 'b'), null); assert.deepEqual(idsIn(null), [])
})
test('the sun says whether it is night and when that changes', () => {
  const at = { next_rising: '2027-01-03T13:20:00+00:00', next_setting: '2027-01-02T23:10:00+00:00' }
  assert.deepEqual(sunNow({ state: 'below_horizon', attributes: at }), { night: true, at: new Date(at.next_rising) }); assert.deepEqual(sunNow({ state: 'above_horizon', attributes: at }), { night: false, at: new Date(at.next_setting) })
  assert.equal(sunNow(undefined), null); assert.equal(sunNow({ state: 'unavailable' }), null); assert.equal(sunNow({ state: 'above_horizon' }).at, null)
})

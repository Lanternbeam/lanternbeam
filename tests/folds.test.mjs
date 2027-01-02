import test from 'node:test'
import assert from 'node:assert/strict'
import { many, readOpen, withFold } from '../public/folds.js'

const store = text => ({ getItem: () => text })
test('sections start closed, and anything unreadable counts as closed', () => {
  for (const text of [null, '', '{', '{}', '7']) assert.deepEqual(readOpen(store(text)), [])
  assert.deepEqual(readOpen({ getItem() { throw new Error('blocked') } }), []); assert.deepEqual(readOpen(undefined), [])
  assert.deepEqual(readOpen(store('["calendar",3,"map"]')), ['calendar', 'map'])
})
test('opening and closing is remembered once for each section', () => {
  assert.deepEqual(withFold(['a', 'b'], 'a', true), ['b', 'a']); assert.deepEqual(withFold(['a', 'b'], 'a', false), ['b']); assert.deepEqual(withFold([], 'a', false), [])
  assert.equal(withFold(Array.from({ length: 300 }, (_, i) => String(i)), 'x', true).length, 200)
})
test('a count reads well', () => { assert.equal(many(1, 'link'), '1 link'); assert.equal(many(0, 'link'), '0 links'); assert.equal(many(2, 'side of the bed', 'sides of the bed'), '2 sides of the bed') })

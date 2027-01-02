import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { printerPicture } from '../public/model.js'
import { motionStyle, pictureFor, pictureWords } from '../public/printerpic.js'
import { MOTION } from '../public/printers/motion.js'

test('every model has all its pictures, and there are no others', async () => {
  const want = Object.entries(MOTION).flatMap(([name, at]) => ['off', 'on', 'head-off', 'head-on', ...at.bed ? ['bed', 'both', 'hot', 'hotboth'] : [], ...at.tube ? ['tube-off', 'tube-on'] : ['mask']].map(s => `${name}-${s}.webp`))
  assert.deepEqual((await readdir(new URL('../public/printers/', import.meta.url))).filter(f => f.endsWith('.webp')).sort(), want.sort())
  for (const name in MOTION) assert.equal(printerPicture(name), name)
  for (const f of want) assert.equal((await readFile(new URL(`../public/printers/${f}`, import.meta.url))).toString('latin1', 8, 12), 'WEBP')
})

test('each way the lights can be on has its picture', () => {
  const at = (chamber, bed, has = true) => pictureFor({ chamber, bed }, has)
  assert.deepEqual([at(false, null), at(true, null), at(false, 'blue'), at(true, 'blue'), at(false, 'red'), at(true, 'red')], ['off', 'on', 'bed', 'both', 'hot', 'hotboth'])
  assert.deepEqual([at(false, 'blue', false), at(true, 'red', false)], ['off', 'on'])
  assert.equal(pictureWords('H3C', { chamber: false, bed: 'red', moving: true }, true), 'H3C, chamber light off, heatbed light on and red, printing'); assert.equal(pictureWords('A1', { chamber: true, bed: null, moving: false }), 'A1, chamber light on')
})

test('the filament tube stretches with the head and stays fixed at its other end', () => {
  const at = { size: [200, 100], left: [-.1, 0], right: [.2, .02], tube: [.4, .2, .8, .2] }, s = motionStyle(at)
  assert.deepEqual([s['--lx'], s['--rx'], s['--ry'], s['--held']], ['-10%', '20%', '2%', '80% 20%']); assert.deepEqual([s['--ls'], s['--rs']], ['1.2500', '0.5000'])
  // At the head, 80 pixels left of the fixed end, the tube has moved exactly as far as the head: 40 right and 2 down.
  const x = -80 * s['--rs'], y = Math.tan(parseFloat(s['--ra']) * Math.PI / 180) * x; assert.equal(x + 80, 40); assert.ok(Math.abs(y - 2) < .01)
  assert.equal(motionStyle({ size: [1, 1], left: [0, 0], right: [0, 0] })['--held'], undefined)
})

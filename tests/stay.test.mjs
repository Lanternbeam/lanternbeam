import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stopAt } from '../public/stay.js'
const read = f => readFile(new URL('../public/' + f, import.meta.url), 'utf8')

test('a title stops below the bar where the whole page scrolls, and at the top of the middle elsewhere', () => {
  assert.deepEqual(stopAt('sticky', 97.6), { scrolls: 'page', under: '97px' })
  for (const position of ['relative', 'static']) assert.deepEqual(stopAt(position, 66), { scrolls: 'middle', under: '0px' })
})
test('every look keeps the title and Close in place, and people’s own styles still come last', async () => {
  for (const look of ['', 'command/', 'wizard/', 'galaxy/']) {
    const files = [...(await read(look + 'index.html')).matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(x => x[1]).filter(x => x !== '/custom/custom.css')
    assert.equal(files.at(-1), '/stay.css', look || 'lantern')
  }
  assert.ok((await read('index.html')).indexOf('/custom/custom.css') > (await read('index.html')).indexOf('/stay.css'))
})

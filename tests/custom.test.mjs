import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { VERSION, withDefaults } from '../public/settings.js'
import { cardsOf, drawn, homeFor, startOf, tabsOf } from '../public/custom.js'

test('only complete tabs and cards are taken', () => {
  const draw = () => []
  assert.deepEqual(tabsOf({ tabs: [{ id: 'garden', name: 'Garden', draw }, { id: 'Bad id', name: 'x', draw }, { id: 'a', draw }, { id: 'b', name: 'B' }, null] }).map(t => t.id), ['garden'])
  assert.deepEqual(tabsOf({}), []); assert.deepEqual(tabsOf(null), []); assert.equal(cardsOf({ cards: [draw, 7] }).length, 1)
})

test('a mistake in a custom tab shows a message, and a live part that fails is stopped', t => {
  t.mock.method(globalThis, 'setTimeout', () => {})
  assert.deepEqual(drawn(() => { throw new Error('x') }, {}, () => 'sorry'), ['sorry']); assert.deepEqual(drawn(() => ['a', null], {}), ['a']); assert.deepEqual(drawn(() => 'a', {}), ['a'])
  const painters = [], sent = [], home = homeFor({ painters, send: (...a) => sent.push(a) }); let runs = 0
  home.live(() => { runs++; throw new Error('x') }); painters[0](); painters[0](); assert.equal(runs, 1)
  home.call('switch.a', 'switch.turn_on', { x: 1 }); assert.deepEqual(sent, [['switch.a', { domain: 'switch' }, 'turn_on', { x: 1 }]])
})

test('the version shown is the version published', async () => { assert.equal(JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')).version, VERSION) })

test('the custom folder can give the first settings, and saved ones win', () => {
  const start = startOf({ start: { name: 'A', links: [{ name: 'R', url: 'https://r.example/' }, { name: 'bad', url: 'javascript:alert(1)' }], plugs: { p1: 'switch.a' }, right: 7, other: 1 } })
  assert.deepEqual(start, { name: 'A', links: [{ name: 'R', url: 'https://r.example/' }], plugs: { p1: 'switch.a' } })
  assert.equal(withDefaults(null, start).name, 'A'); assert.equal(withDefaults({ name: 'B' }, start).name, 'B'); assert.deepEqual(withDefaults(null, startOf({})).links, [])
})

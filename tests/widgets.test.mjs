import test from 'node:test'
import assert from 'node:assert/strict'
import { keeper } from '../public/keep.js'
import { days, fit, forecastType, openItems, pressTab, put, quickTabs, shown, step, tallOf, tidy, tooLong, whole, WIDGETS } from '../public/widgets.js'

const all = () => true, without = (...gone) => id => !gone.includes(id)

test('without a choice the dashboard is the usual one', () => {
  const now = shown(null, all)
  assert.deepEqual(now, { left: ['today', 'security'], middle: ['quick'], right: ['weather', 'climate', 'ai', 'studio', 'energy'] })
  assert.deepEqual(shown(tidy({}), all), now)
})
test('recent motion fills a short right column, but only in the usual places', () => {
  const few = without('ai', 'studio', 'energy'); assert.deepEqual(shown(null, few).right, ['weather', 'climate', 'recent'])
  assert.deepEqual(shown(put(whole(null, all), 'energy', 'off'), few).right, ['weather', 'climate'])
})
test('a widget goes where it is put, and never stands twice', () => {
  let v = put(whole(null, all), 'weather', 'left', 'security'); assert.deepEqual(shown(v, all).left, ['today', 'weather', 'security']); assert.ok(!shown(v, all).right.includes('weather'))
  v = put(v, 'weather', 'middle'); assert.deepEqual(shown(v, all).middle, ['quick', 'weather'])
  v = put(v, 'weather', 'off'); assert.ok(!Object.values(shown(v, all)).flat().includes('weather')); assert.ok(whole(v, all).off.includes('weather'))
  assert.equal(new Set(Object.values(whole(v, all)).flat()).size, WIDGETS.length); assert.equal(Object.values(whole(v, all)).flat().length, WIDGETS.length)
  assert.deepEqual(put(whole(null, all), 'clock', 'left', 'gone').left.at(-1), 'clock')
})
test('a step passes over what this home does not have, which keeps its place', () => {
  const here = without('ai', 'studio'), v = step(whole(null, here), 'energy', -1, here)
  assert.deepEqual(shown(v, here).right, ['weather', 'energy', 'climate']); assert.deepEqual(shown(v, all).right, ['weather', 'energy', 'climate', 'ai', 'studio'])
  const down = step(v, 'weather', 1, here); assert.deepEqual(shown(down, here).right, ['energy', 'weather', 'climate'])
  const first = whole(null, all); assert.equal(step(first, 'weather', -1, all), first); assert.equal(step(first, 'energy', 1, all), first)
})
test('what an update adds goes to its usual place or waits, also with places of one’s own', () => {
  const old = tidy({ left: ['weather'], right: ['climate'], off: ['security'] }), now = whole(old, all)
  assert.deepEqual(now.left, ['weather', 'today']); assert.ok(now.off.includes('security') && now.off.includes('clock')); assert.equal(now.right[0], 'climate')
})
test('damaged choices count as the usual ones, and unknown widgets are kept but not shown', () => {
  for (const v of [null, undefined, 3, 'x', [], {}, { left: 'weather' }, { left: [4, null, '<b>'] }]) assert.equal(tidy(v), null)
  const v = tidy({ left: ['weather', 'weather', 'later'], right: ['weather'] }); assert.deepEqual(v, { left: ['weather', 'later'], middle: [], right: [], off: [] })
  assert.ok(!shown(v, all).left.includes('later')); assert.ok(put(whole(v, all), 'clock', 'left').left.includes('later'))
})
test('every widget says what it is, and what is missing when it can be', () => { for (const w of WIDGETS) { assert.ok(w.name && w.icon && w.about.endsWith('.')); assert.ok(w.at || w.to) } })

test('the coming days, also when day and night come apart', () => {
  const now = new Date(2027, 0, 5, 15), at = (d, h) => new Date(2027, 0, d, h).toISOString()
  assert.deepEqual(days([{ datetime: at(4, 12), temperature: 50 }, { datetime: at(5, 12), condition: 'rainy', temperature: 60, templow: 41, precipitation_probability: 70 }], 'daily', now), [{ at: +new Date(2027, 0, 5, 12), sky: 'rainy', high: 60, low: 41, rain: 70 }])
  const two = days([{ datetime: at(5, 18), is_daytime: false, condition: 'cloudy', temperature: 40 }, { datetime: at(6, 6), is_daytime: true, condition: 'sunny', temperature: 66 }, { datetime: at(6, 18), is_daytime: false, condition: 'clear-night', temperature: 39 }], 'twice_daily', now)
  assert.deepEqual(two.map(d => [d.sky, d.high, d.low, d.rain]), [['cloudy', null, 40, null], ['sunny', 66, 39, null]])
  assert.deepEqual(days(null, 'daily', now), []); assert.equal(forecastType({ attributes: { supported_features: 6 } }), 'twice_daily'); assert.equal(forecastType({ attributes: { supported_features: 3 } }), 'daily'); assert.equal(forecastType({ attributes: {} }), null)
})
test('only open items of a list', () => { assert.deepEqual(openItems([{ summary: 'Milk', status: 'needs_action' }, { summary: 'Eggs', status: 'completed' }, null]).map(i => i.summary), ['Milk']); assert.deepEqual(openItems(undefined), []) })

test('the choice is kept with the account, and a refusal brings the old one back', async () => {
  const sent = []; let tell, fail = false
  const conn = { subscribeMessage: async (got, q) => { tell = got; sent.push(q.type); got({ value: { left: ['weather'] } }) }, sendMessagePromise: async q => { if (fail) throw new Error('no'); sent.push(q.value) } }
  const box = keeper('k', tidy); let drawn = 0; assert.equal(await box.set(conn, tidy({ left: ['clock'] })), 'not loaded'); assert.equal(box.now(), null)
  await box.open(conn, () => drawn++); assert.deepEqual(box.now().left, ['weather']); assert.equal(drawn, 1)
  const a = box.set(conn, tidy({ left: ['clock'] })), b = box.set(conn, tidy({ right: ['clock'] })); assert.deepEqual([await a, await b], ['', '']); assert.deepEqual(sent.at(-1).right, ['clock'])
  tell({ value: box.now() }); assert.equal(drawn, 1)
  fail = true; assert.equal(await box.set(conn, null), 'not saved'); assert.deepEqual(box.now().right, ['clock'])
})

test('Quick access opens the usual pages until someone chooses, in the order they chose', () => {
  const tabs = id => ['devices', 'lights', 'security', 'insights', 'solar', 'settings'].includes(id)
  assert.deepEqual(quickTabs(null, () => true), ['devices', 'lights', 'security', 'map']); assert.deepEqual(quickTabs(null, tabs), ['devices', 'lights', 'security', 'insights'])
  let v = pressTab(null, whole(null, all), 'devices', tabs); assert.deepEqual(quickTabs(v, tabs), ['lights', 'security', 'insights'])
  v = tidy(pressTab(v, v, 'solar', tabs)); assert.deepEqual(quickTabs(v, tabs), ['lights', 'security', 'insights', 'solar'])
  assert.deepEqual(put(whole(v, all), 'clock', 'left').quick, v.quick); assert.deepEqual(step(whole(v, all), 'climate', -1, all).quick, v.quick)
})
test('a page that one look lacks keeps its place, one button always stays, and four fit', () => {
  const full = { quick: ['temps', 'solar'] }, here = id => id !== 'temps'
  assert.deepEqual(quickTabs(full, here), ['solar']); assert.equal(pressTab(full, full, 'solar', here), full)
  assert.deepEqual(pressTab(full, full, 'lights', here).quick, ['solar', 'lights', 'temps']); assert.deepEqual(quickTabs({ quick: ['temps'] }, here), ['devices', 'lights', 'security', 'map'])
  const four = { quick: [...'abcd'] }; assert.equal(pressTab(four, four, 'e', all), four); assert.deepEqual(quickTabs({ quick: [...'abcdef'] }, all), [...'abcd'])
  assert.deepEqual(tidy({ quick: ['solar', 'solar', 4, '<b>'] }).quick, ['solar'])
})

test('a widget that only some looks have waits in Settings once someone chose, and stands in its usual place before', () => {
  const list = [...WIDGETS, { id: 'network', at: 'right', some: true }]; assert.ok(shown(null, all, list).right.includes('network')); assert.ok(whole(whole(null, all), all, list).off.includes('network'))
})

test('a column holds what fits the height of the screen, drawn smaller when it must, and never more', () => {
  const ids = ['weather', 'climate', 'ai', 'studio', 'energy']
  assert.deepEqual(fit('right', ids, 800), { small: false, ids, out: [] }); assert.deepEqual(fit('right', ids, 620), { small: true, ids, out: [] })
  const little = fit('right', ids, 500); assert.deepEqual(little, { small: true, ids: ids.slice(0, 4), out: ['energy'] }); assert.deepEqual(fit('left', ids, 200).ids, [])
  assert.deepEqual(fit('right', WIDGETS.map(w => w.id), null).out, [])
  for (const w of WIDGETS) { const [roomy, small] = tallOf(w.id); assert.ok(roomy >= small && small > 60, w.id) }
})
test('a change that makes a side too long is named, one that makes it shorter is not', () => {
  const at = { left: ['security'], middle: ['quick'], right: ['weather', 'climate', 'ai', 'studio', 'energy'] }, more = { ...at, right: [...at.right, 'clock'] }
  assert.equal(tooLong(at, more, 620), 'right'); assert.equal(tooLong(at, more, null), ''); assert.equal(tooLong(more, at, 400), ''); assert.equal(tooLong(at, more, 1000), '')
  assert.equal(tooLong(at, { ...at, left: ['security', 'bulbs', 'todo'] }, 620), 'left')
})

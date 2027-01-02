import test from 'node:test'
import assert from 'node:assert/strict'
import { ICONS } from '../public/command/icons.js'
import { cardEntry, checkWidget, daysUntil, dropOwn, filled, keepOwn, ownEntries, promptForWidget, readPasted, SAMPLE, share, SHOWS, SIGNS, swapped, thingsFor, tallFor, tidyOwn, widgetsOf } from '../public/ownwidgets.js'
import { setOwn, shown, tallOf, WIDGETS } from '../public/widgets.js'
import { registry, states } from './practice/home.mjs'

const reg = { areas: registry.area, devices: registry.device, entities: registry.entity }, w = parts => ({ lanternbeam: 'widget', name: 'X', parts })
test('the example in the text is a widget the page takes, and the text names every part', () => {
  assert.equal(checkWidget(SAMPLE).name, 'Porch'); const text = promptForWidget('the porch', []); assert.ok(text.includes(JSON.stringify(SAMPLE)) && text.includes('What I want: the porch'))
  for (const s of SHOWS) assert.ok(text.includes(`"show": "${s}"`), s)
  for (const s of SIGNS) assert.ok(ICONS[s], s)
})
test('a pasted answer is read with words around it and bent quotes, and a fault is said in words', () => {
  const raw = JSON.stringify(SAMPLE); for (const t of [raw, `Here it is:\n\`\`\`json\n${raw}\n\`\`\`\nEnjoy!`, raw.replace(/"(.*?)"/g, '“$1”')]) assert.equal(readPasted(t).name, 'Porch')
  for (const [t, said] of [['', /Paste/], ['hello', /not a widget/], ['{ "lanternbeam": ', /not a widget/], ['{ "a": }', /damaged/], ['{"a":1}', /not a widget/]]) assert.match(readPasted(t), said)
  assert.match(checkWidget({ lanternbeam: 'widget', parts: [] }), /no name/); assert.match(checkWidget(w([])), /no parts/); assert.match(checkWidget(w(Array(13).fill({ show: 'text', text: 'a' }))), /13 parts/)
  for (const [p, said] of [[{ show: 'html', id: 'a.b' }, /Part 1 has "show": "html"/], [{ show: 'toString' }, /doesn’t know/], [{ show: 'value' }, /id of a device/], [{ show: 'value', id: 'https://x.y' }, /id of a device/], [{ show: 'bar', id: 'sensor.a', min: 5, max: 5 }, /above min/], [{ show: 'chart', id: 'light.a' }, /sensor/], [{ show: 'camera', id: 'light.a' }, /camera/], [{ show: 'button', id: 'lock.front' }, /scene/], [{ show: 'days', date: 'soon' }, /date/], [{ show: 'text' }, /text/], [null, /not complete/]]) assert.match(checkWidget(w([p])), said)
})
test('only what belongs to a widget is kept', () => {
  const got = checkWidget({ ...w([{ show: 'value', id: 'sensor.a', url: 'x', name: 'A'.repeat(90) }]), icon: 'nope', size: 'large', draw: 'x' })
  assert.deepEqual(got, { lanternbeam: 'widget', name: 'X', about: '', icon: 'puzzle', parts: [{ show: 'value', id: 'sensor.a', name: 'A'.repeat(40) }] })
  assert.equal(tidyOwn('x'), null); assert.equal(tidyOwn([{ id: '<b>', ...got }]), null); assert.equal(tidyOwn([{ id: 'mine-x', ...got }, { id: 'mine-x', ...got }]).length, 1)
})
test('a widget keeps its id when it changes, and a new one never takes the place of a deleted one', () => {
  const x = checkWidget(SAMPLE); let list = keepOwn(null, x); assert.equal(list[0].id, 'mine-porch'); list = keepOwn(list, x); assert.equal(list[1].id, 'mine-porch-2')
  list = keepOwn(list, { ...x, name: 'Yard' }, 'mine-porch'); assert.deepEqual(list.map(v => [v.id, v.name]), [['mine-porch', 'Yard'], ['mine-porch-2', 'Porch']])
  assert.equal(keepOwn(null, x, '', ['mine-porch'])[0].id, 'mine-porch-2'); assert.equal(keepOwn(null, { ...x, name: '日本' })[0].id, 'mine-widget'); assert.equal(dropOwn(dropOwn(list, 'mine-porch'), 'mine-porch-2'), null); assert.deepEqual(tidyOwn(list), list)
})
test('own widgets join the list: pasted ones wait, cards from before are on the page, and they leave again', () => {
  const draw = () => [], count = WIDGETS.length, code = widgetsOf({ widgets: [{ id: 'mail', name: 'Mail', place: 'right', size: 'small', draw }, { id: 'pool', name: 'Pool', draw }, { id: 'Bad', name: 'x', draw }, { id: 'a', draw }, { id: 'mail', name: 'Twice', draw }, null] })
  assert.deepEqual(code.map(c => c.id), ['own-mail', 'own-pool']); assert.deepEqual(widgetsOf(null), [])
  setOwn([...code, cardEntry(draw, 0, 'Mailbox'), ...ownEntries(keepOwn(null, checkWidget(SAMPLE)))]); const at = shown(null, () => true)
  assert.ok(at.right.includes('own-mail') && at.left.includes('own-card-1')); assert.ok(!Object.values(at).flat().some(id => id === 'own-pool' || id === 'mine-porch')); assert.deepEqual(tallOf('mine-porch'), tallFor(SAMPLE))
  setOwn([]); assert.equal(WIDGETS.length, count); assert.equal(tallOf('own-mail'), undefined)
})
test('a shared widget has an id of its own, and stays where it was put', () => {
  const x = checkWidget(SAMPLE), home = keepOwn([], x, '', [], 'home'); assert.equal(home[0].id, 'home-porch'); assert.deepEqual(tidyOwn(home, 'home'), home); assert.equal(tidyOwn(home), null); assert.equal(tidyOwn([{ ...x, id: ['home-a'] }], 'home'), null); assert.equal(ownEntries(home)[0].own, 'shared')
  assert.deepEqual(swapped({ left: ['a', 'mine-porch'], quick: null }, 'mine-porch', 'home-porch'), { left: ['a', 'home-porch'], quick: null }); assert.equal(swapped(null, 'a', 'b'), null)
})
test('a widget asks for the height its parts need', () => {
  const one = tallFor(w([{ show: 'value', id: 'sensor.a' }])), two = tallFor(w([{ show: 'value', id: 'sensor.a' }, { show: 'control', id: 'light.a' }])); assert.ok(one[0] >= one[1] && two[0] - one[0] === 104)
  for (const show of SHOWS) for (const n of tallFor(w([{ show, id: 'sensor.a', text: 'a', date: '2027-01-01' }]))) assert.ok(n > 60, show)
})
test('what parts say', () => {
  assert.equal(filled('It is {sensor.a}, {not one}.', id => id === 'sensor.a' ? '70°' : '?'), 'It is 70°, {not one}.')
  assert.equal(share('50', 0, 200), .25); assert.equal(share('300', 0, 200), 1); assert.equal(share('unknown', 0, 1), null); assert.equal(share('', 0, 1), null)
  const day = new Date(2027, 2, 13, 23, 30); assert.deepEqual(['2027-03-13', '2027-03-14', '2027-03-12', '2027-03-20', '2027-03-01'].map(d => daysUntil(d, day)), ['Today', 'Tomorrow', 'Yesterday', 'In 7 days', '12 days ago'])
})
test('the text lists devices by room, without where people are', () => {
  const things = thingsFor({ ...states, 'person.alex': { attributes: {} }, 'device_tracker.phone': { attributes: {} } }, reg), text = promptForWidget('', things, { id: 'mine-porch', ...SAMPLE })
  assert.ok(text.includes(': light.living_room_lamp')); assert.ok(!/person\.|device_tracker\./.test(text)); assert.ok(text.includes('Please change') && !text.includes('mine-porch'))
})

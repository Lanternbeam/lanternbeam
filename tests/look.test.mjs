import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { about, address, looksFrom, nameOf, wants } from '../public/look.js'
import { beams } from '../public/lantern/beam.js'
import { stationOf } from '../public/command/station.js'
import { linesOf } from '../public/command/plan.js'
import { BALL, CREATURES, ceiling, seats, frames, lasts, when } from '../public/wizard/beasts.js'
import { SIZE, cover, dim, upTo } from '../public/wizard/scene.js'
import { forRoom, whoComes } from '../public/wizard/who.js'

const store = look => ({ getItem: () => look }), ids = mine => looksFrom(mine).map(([id]) => id)
test('Lanternbeam is what everyone starts with, and everyone can choose', () => {
  for (const none of [null, 'nonsense', 'original', 'toString']) assert.equal(wants(store(none)), null)
  for (const look of ['command', 'wizard', 'galaxy']) { assert.equal(wants(store(look)), look); assert.equal(address(look), `/${look}/`) }
  assert.equal(address('original'), '/'); assert.match(about(looksFrom(null)), /JARVIS, Wizard and Galaxy work /); assert.match(about(looksFrom({ galaxy: false })), /JARVIS and Wizard work /); assert.match(about(looksFrom({ wizard: false, galaxy: false })), /JARVIS works /)
})
test('the custom folder can rename the other looks or leave them out', () => {
  const name = (look, mine) => nameOf(looksFrom(mine), look)
  assert.equal(name('command', null), 'JARVIS'); assert.equal(name('command', { tabs: [] }), 'JARVIS'); assert.equal(name('command', { command: { name: ' Bridge ' } }), 'Bridge'); assert.equal(name('command', { command: { name: 7 } }), 'JARVIS'); assert.equal(name('wizard', { wizard: { name: 'Keep' } }), 'Keep')
  assert.deepEqual(ids(null), ['original', 'command', 'wizard', 'galaxy']); assert.deepEqual(ids({ wizard: false }), ['original', 'command', 'galaxy']); assert.equal(name('galaxy', { galaxy: { name: 'Space' } }), 'Space')
  assert.deepEqual(ids({ command: false }), ['original'], 'who left the second look out before the others existed still has only the first'); assert.deepEqual(ids({ command: false, wizard: {} }), ['original', 'wizard']); assert.deepEqual(ids({ command: false, galaxy: {} }), ['original', 'galaxy'])
})

test('a floor becomes a station around its own rooms', () => {
  const floor = { ratio: 1.5, rooms: [{ area: 'a', parts: [[.1, .2, .3, .4]] }, { area: 'b', parts: [[.4, .2, .4, .4]] }] }, s = stationOf(floor, true)
  assert.deepEqual(s.rooms, [[150, 200, 450, 400], [600, 200, 600, 400]]); assert.deepEqual(s.middle, [675, 400]); assert.equal(s.wings.length, 16)
  for (const [x, , w] of s.wings) assert.ok(x + w < 150 - 42 || x > 1200 + 42, 'the wings stay clear of the hull')
  assert.equal(stationOf(floor).wings.length, 0, 'no wings without solar'); assert.deepEqual(stationOf(floor).stars, s.stars)
})
// A made-up drawing, 40 dots wide and 30 high: a house with walls from (5, 6) to (34, 25).
function drawing(paper, ink) {
  const data = new Uint8ClampedArray(40 * 30 * 4)
  for (let y = 0; y < 30; y++) for (let x = 0; x < 40; x++) { const wall = x >= 5 && x <= 34 && y >= 6 && y <= 25 && (x === 5 || x === 34 || y === 6 || y === 25); data.set([...wall ? ink : paper, 255], (y * 40 + x) * 4) }
  return linesOf(data, 40, 30)
}
test('a floor picture becomes lines of light, whatever its colors', () => {
  for (const [paper, ink] of [[[255, 255, 255], [0, 0, 0]], [[236, 214, 170], [40, 30, 20]], [[20, 40, 90], [230, 240, 255]], [[250, 250, 250], [150, 150, 150]]]) {
    const { dots, box } = drawing(paper, ink), at = (x, y) => dots[(y * 40 + x) * 4 + 3]
    assert.equal(at(5, 10), 255, 'a wall shines'); assert.equal(at(20, 15), 0, 'paper is clear inside'); assert.equal(at(1, 1), 0, 'and outside')
    assert.deepEqual(box.map(v => Math.round(v * 1000)), [125, 200, 750, 667])
  }
})
test('a picture with nothing on it has no lines', () => { const { dots, box } = drawing([240, 240, 240], [238, 240, 240]); assert.equal(box, null); assert.ok(dots.every((v, i) => i % 4 < 3 || v === 0)) })
test('the station goes around the whole drawing, also where no room is set up', () => {
  const floor = { ratio: 1, rooms: [{ area: 'a', parts: [[.2, .2, .2, .2]] }] }, s = stationOf(floor, true, [.1, .1, .8, .7])
  assert.deepEqual(s.hull, [[100, 100, 800, 700]]); assert.deepEqual(s.rooms, [[200, 200, 200, 200]], 'the rooms stay as they were drawn'); assert.deepEqual(s.middle, [500, 450])
  for (const [x, , w] of s.wings) assert.ok(x + w < 100 - 42 || x > 900 + 42, 'the wings stay clear of the hull')
  assert.deepEqual(stationOf(floor, false, [.3, .3, .5, .5]).hull, [[200, 200, 600, 600]], 'a room that sticks out is inside too')
  assert.deepEqual(stationOf(floor).hull, stationOf(floor).rooms, 'without a picture it follows the rooms'); assert.deepEqual(stationOf({ ratio: 1, rooms: [] }, false, [0, 0, 1, 1]).rooms, [], 'no room is made up')
})
test('a floor without rooms still has a deck', () => assert.equal(stationOf({ ratio: 1, rooms: [] }).rooms.length, 1))

test('a page or room is visited by a creature that belongs there first', () => {
  assert.equal(whoComes('settings', '', 0, .9), 'book'); assert.equal(whoComes('bed', '', 0, .9), 'calf'); assert.equal(whoComes('devices', 'Kitchen', 0, .9), 'elf'); assert.equal(whoComes('devices', '', 1, .9), 'elf', 'elves turn up everywhere')
  assert.equal(whoComes('printers', '', 0, .9), 'dragon'); assert.equal(whoComes('devices', 'Front Yard', 0, .9), 'hippogriff'); assert.equal(forRoom('Front Yard'), 'hippogriff'); assert.equal(forRoom(''), null)
})
test('every creature that can come has a drawing', () => {
  for (const page of ['dash', 'map', 'security', 'devices', 'solar', 'printers', 'bed', 'temps', 'people', 'insights', 'settings', 'lights', 'automations', 'integrations', 'unknown page']) for (let n = 0; n < 6; n++) for (const luck of [0, .9]) assert.ok(CREATURES[whoComes(page, '', n, luck)], page)
  for (const room of ['Kitchen', 'Garage', 'Office', 'Studio', 'Bedroom', 'Front Yard', 'Living Room', 'Bathroom', 'Laundry', 'Basement', 'Entry']) assert.ok(CREATURES[whoComes('devices', room, 0)], room)
})
// Wizard's own first page has to keep the parts that command/app.js looks for.
test('the first pages have the same body', async () => {
  const body = async f => (await readFile(new URL(f, import.meta.url), 'utf8')).match(/<body>[\s\S]*<\/body>/)[0]
  for (const look of ['wizard/', '']) assert.equal(await body(`../public/${look}index.html`), await body('../public/command/index.html'))
})
test('every creature has its sheet in both sizes, and its reel shows only poses that are on it', async () => {
  for (const [name, c] of [...Object.entries(CREATURES), ['goldwing', BALL]]) {
    for (const size of ['', '-s']) assert.ok((await stat(new URL(`../public/wizard/art/${name}${size}.webp`, import.meta.url))).size < 450000, name)
    assert.ok(c.reel.every(([pose, ms]) => pose >= 0 && pose < c.poses && ms > 0), name); const list = frames(c); assert.equal(list[0].offset, 0); assert.equal(list.at(-1).offset, 1); assert.ok(list.every((f, i) => !i || f.offset >= list[i - 1].offset), name)
  }
  assert.equal(when([[0, 100], [1, 50], [2, 50]], 2), 150); assert.equal(lasts([[0, 100], [1, 50]]), 150)
})
test('as many windows are lit as lights are on, and the lake mirrors only those', () => {
  assert.equal(upTo(0), 0); assert.equal(upTo(1), 255); assert.ok(upTo(.01) >= 2)
  // Two windows side by side above two rows of water, 200 wide. The left has number 10, the right 200.
  const wide = 200, light = new Uint8ClampedArray(wide * 4 * 4).fill(100), numbers = new Uint8ClampedArray(wide * 4 * 4); for (let y = 0; y < 2; y++) for (let x = 0; x < wide; x++) numbers[(y * wide + x) * 4] = x < 100 ? 10 : 200
  const half = dim(light.slice(), numbers, wide, 128, 2), at = (x, y) => half[(y * wide + x) * 4]; assert.equal(at(20, 0), 100); assert.equal(at(180, 0), 0); assert.equal(at(20, 3), 100); assert.equal(at(180, 3), 0)
  assert.ok(dim(light.slice(), numbers, wide, 255, 2).every(v => v === 100))
})
test('a picture fills its frame without bending', () => { for (const [w, h] of [[900, 560], [370, 350], [400, 200]]) { const { k, x, y } = cover(w, h); assert.ok(x <= .001 && y <= .001 && x + SIZE[0] * k >= w - .001 && y + SIZE[1] * k >= h - .001) } })
test('nobody looks over a panel so high up that its head would be cut off', () => {
  const at = (top, width = 300) => ({ top, width }), panels = [at(90), at(260), at(420), at(420, 100), at(800)]
  assert.deepEqual(seats(panels, 210, 66, 830).map(r => r.top), [420]); assert.deepEqual(seats(panels, 153, 66, 830).map(r => r.top), [260, 420]); assert.deepEqual(seats(panels, 900, 66, 830), [])
  assert.ok(ceiling(430, 900, 66) > 66 + 45)
})
test('the lighthouse has all its pictures, day and night apart, in both sizes', async () => {
  const size = async f => (await stat(new URL(`../public/lantern/art/${f}.webp`, import.meta.url))).size
  for (const view of ['light', 'cottage']) for (const time of ['day', 'night']) for (const part of ['', '-glow', '-rank']) for (const s of ['', '-s']) assert.ok(await size(`${view}-${time}${part}${s}`) < 300000, view)
  for (const thing of ['doorlock', 'camera', 'printer']) assert.ok(await size(thing) < 40000, thing)
})
test('the beam sweeps both ways and shines at you once in each half turn', () => {
  const [a, b] = beams(0); assert.deepEqual([a.way, b.way], [1, -1]); assert.ok(a.long > .999 && b.long > .999 && a.flash < .001)
  const ahead = beams(Math.PI / 2); assert.ok(ahead[0].long < .001 && ahead[0].flash > .999 && ahead[1].flash === 0)
})
test('the colors people set in the custom folder lead in the first look', async () => {
  const page = await readFile(new URL('../public/index.html', import.meta.url), 'utf8'), css = await readFile(new URL('../public/lantern/lantern.css', import.meta.url), 'utf8')
  assert.ok(page.indexOf('/custom/custom.css') > page.indexOf('/lantern/lantern.css'), 'their file comes last'); for (const name of ['--teal', '--navy', '--panel']) assert.match(css, new RegExp(`var\\(${name}\\)`))
})

test('the Themes widget offers the looks of this page, or the choice from the custom folder', async () => {
  const { themesFrom } = await import('../public/look.js'), looks = [['original', 'Lanternbeam'], ['wizard', 'Wizard']]
  assert.deepEqual(themesFrom(null, 'wizard', looks).list, looks); assert.equal(themesFrom(null, 'wizard', looks).now, 'wizard')
  const pick = () => {}, own = themesFrom({ themes: { now: 'a', list: [['a', ' One '], ['b', 'Two'], ['c'], 'd'], pick } }, 'original', looks); assert.deepEqual(own, { now: 'a', list: [['a', 'One'], ['b', 'Two']], pick })
  assert.deepEqual(themesFrom({ themes: { list: [['a', 'One']] } }, 'original', looks).list, looks)
})

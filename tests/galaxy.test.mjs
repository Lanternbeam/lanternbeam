import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { CREWS, whoComes } from '../public/galaxy/who.js'
import { SIDES, sideOf } from '../public/galaxy/words.js'

const at = f => new URL('../public/' + f, import.meta.url), PAGES = ['dash', 'map', 'map3d', 'calendar', 'security', 'devices', 'lights', 'solar', 'printers', 'bed', 'temps', 'people', 'insights', 'settings', 'automations', 'integrations']
// The first page has to keep the parts that command/app.js looks for.
test('the first page has the same body as JARVIS', async () => {
  const body = async f => (await readFile(at(f), 'utf8')).match(/<body>[\s\S]*<\/body>/)[0]; assert.equal(await body('galaxy/index.html'), await body('command/index.html'))
})
test('both sides name the same pages and panels, and say the plain name too', () => {
  const [a, b] = [SIDES.accord, SIDES.bastion], ids = s => s.tabs.map(t => t.id ?? t[0]); assert.deepEqual(ids(a), ids(b)); assert.equal(ids(a).length, 13); assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort())
  for (const part of ['titles', 'heading']) if (a[part] && typeof a[part] === 'object') assert.deepEqual(Object.keys(a[part]).sort(), Object.keys(b[part]).sort(), part)
  for (const s of [a, b]) for (const t of s.tabs) assert.ok(JSON.stringify(t).split('"').length > 4, JSON.stringify(t))
  assert.equal(sideOf('bastion'), 'bastion'); assert.equal(sideOf('nonsense'), 'accord'); assert.equal(sideOf(undefined), 'accord'); assert.equal(sideOf('toString'), 'accord')
})
test('the names of pages are our own, and every sign has a drawing', async () => {
  assert.doesNotMatch(JSON.stringify(SIDES), /star wars|jedi|sith|droid|lightsab|republic|imperial|holo|hyperspace|death star|wookiee/i)
  const { ICONS } = await import('../public/command/icons.js'), { MORE_ICONS } = await import('../public/galaxy/icons.js'); for (const s of Object.values(SIDES)) for (const [, , sign] of s.tabs) assert.ok(ICONS[sign] || MORE_ICONS[sign], sign)
})
test('each side sends only its own ships and robots, one that fits the page first', () => {
  for (const side of ['accord', 'bastion']) for (const page of [...PAGES, 'unknown page']) for (const room of ['', 'Garage', 'Entry', 'Kitchen', 'Bedroom']) for (let n = 0; n < 4; n++) for (const luck of [0, .5, .6, .99]) assert.ok(CREWS[side][whoComes(side, page, room, n, luck)], `${side} ${page} ${room}`)
  assert.equal(CREWS.bastion[whoComes('bastion', 'devices', 'Garage', 0)].way, 'walks'); assert.equal(CREWS.accord[whoComes('accord', 'devices', 'Entry', 0)].way, 'peeks')
})
test('every picture is there, in both sizes where a phone gets a small one', async () => {
  const size = async f => (await stat(at(`galaxy/art/${f}.webp`))).size
  for (const [side, crew] of Object.entries(CREWS)) { for (const [name, c] of Object.entries(crew)) { for (const s of ['', '-s']) assert.ok(await size(name + s) < 650000, name); assert.ok(c.reel.every(([pose, ms]) => pose >= 0 && pose < c.poses && ms > 0), name) } for (const thing of ['doorlock', 'camera', 'printer']) assert.ok(await size(`${side}-${thing}`) < 60000, thing) }
  for (const view of ['forest', 'ice', 'city', 'residence']) for (const part of ['day', 'night', 'glow', 'rank']) for (const s of ['', '-s']) assert.ok(await size(`${view}-${part}${s}`) < 450000, view)
})

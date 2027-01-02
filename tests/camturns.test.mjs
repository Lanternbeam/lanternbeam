import test from 'node:test'
import assert from 'node:assert/strict'
import { MOST, REST, tooMany, turnsFrom } from '../public/camturns.js'

// A clock that only moves when told, and a browser's storage.
function world() {
  let t = 1e12, n = 0; const jobs = new Map(), kept = new Map()
  const store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  return { store, kept, set: v => { t = v }, get t() { return t }, page: () => turnsFrom({ store, now: () => t, later: (f, ms) => { jobs.set(++n, [t + ms, f]); return n }, never: id => jobs.delete(id) }),
    pass(ms) { const end = t + ms; for (;;) { const due = [...jobs].filter(([, [at]]) => at <= end).sort((a, b) => a[1][0] - b[1][0])[0]; if (!due) break; t = due[1][0]; jobs.delete(due[0]); due[1][1]() } t = end } }
}
const cameras = (turns, n) => { const went = [], waits = {}; for (let i = 0; i < n; i++) turns.ask(() => went.push(i), s => { waits[i] = s }); return { went, waits } }

test('a house full of cameras starts at once, and more than a minute allows wait and then start by themselves', () => {
  const w = world(), { went, waits } = cameras(w.page(), MOST + 2)
  assert.equal(went.length, MOST); assert.deepEqual(waits, { [MOST]: 60, [MOST + 1]: 60 })
  w.pass(59000); assert.equal(went.length, MOST)
  w.pass(2000); assert.equal(went.length, MOST + 2)
})

test('another look is a new page, but it goes on with the same count, and the views that ended with the old page count too', () => {
  const w = world(), old = w.page(); cameras(old, 6); for (let i = 0; i < 6; i++) old.opened(i)
  w.pass(50000); old.left()
  const { went } = cameras(w.page(), 6)
  assert.equal(went.length, 0)
  w.pass(11000); assert.equal(went.length, 3)
  w.pass(50000); assert.equal(went.length, 6)
})

test('a view starts only when the starts and ends of the last minute leave room', () => {
  const w = world(), turns = w.page(), asked = [], starts = [], on = new Set(); let n = 0
  for (let round = 0; round < 40; round++) { const id = n++; turns.ask(() => { asked.push(w.t); starts.push(asked.filter(at => w.t - at < 60000).length); turns.opened(id); on.add(id) }, () => {}); if (id % 3 === 2 && on.delete(id - 2)) { turns.closed(id - 2); asked.push(w.t) } w.pass(4000) }
  w.pass(600000)
  assert.equal(starts.length, 40); assert.ok(Math.max(...starts) <= MOST)
})

test('after a refusal everything rests, on every page, and then goes on', () => {
  const w = world(), a = w.page(), b = w.page(); a.refused()
  const { went } = cameras(b, 1); assert.equal(went.length, 0)
  w.pass(REST + 1000); assert.equal(went.length, 1)
})

test('one can go first or leave the line', () => {
  const w = world(), turns = w.page(); cameras(turns, MOST); const went = []
  turns.ask(() => went.push('a'), () => {}); const out = turns.ask(() => went.push('b'), () => {}); turns.ask(() => went.push('c'), () => {}, true); out()
  w.pass(61000); assert.deepEqual(went, ['c', 'a'])
})

test('ending a view that never started costs nothing, and ending one twice counts once', () => {
  const w = world(), turns = w.page(); turns.closed('x'); turns.opened('y'); turns.closed('y'); turns.closed('y'); turns.left()
  assert.equal(JSON.parse(w.kept.get('camera-turns')).used.length, 1)
})

test('no storage, nonsense in it, or a clock that was set back never stops the cameras', () => {
  const went = []; turnsFrom({ store: { getItem() { throw Error() }, setItem() { throw Error() } } }).ask(() => went.push(1), () => {}); assert.equal(went.length, 1)
  for (const text of ['nonsense', 'null', '{"used":"x"}', JSON.stringify({ used: Array(20).fill(2e12), until: 2e12 })]) { const w = world(); w.kept.set('camera-turns', text); assert.equal(cameras(w.page(), 1).went.length, 1, text) }
})

test('knows when Google was asked too often, and not when a camera is off', () => {
  assert.ok(tooMany('Nest API error: Too Many Requests response from API (429): RESOURCE_EXHAUSTED (429): Rate limited for the ExecuteDeviceCommand API for the user.'))
  assert.ok(!tooMany('Nest API error: Bad Request response from API (400): FAILED_PRECONDITION (400): The camera is not available for streaming.')); assert.ok(!tooMany(undefined))
})

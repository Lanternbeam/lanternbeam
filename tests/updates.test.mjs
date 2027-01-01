import test from 'node:test'
import assert from 'node:assert/strict'
import { actsAs, kindOf, isNewer, newsSince, promptFor, stepsTo } from '../public/updates.js'
import { isOld, latest, newestRelease, releases } from '../src/updates.mjs'
import worker from '../src/worker.mjs'

const LOG = `# Version log

## Not released yet

- Secret plans

## 1.6.0, March 1, 2027

- A **new** look. [What it does](docs/new.md)
- See [elsewhere](https://example.com/a) and [not this](javascript:alert)

## 1.5.10, February 2, 2027

- A fix

## 1.5.2, January 2, 2027

- Old news
`
test('numbers are compared as numbers', () => {
  for (const [a, b] of [['1.5.2', '1.5.1'], ['1.5.10', '1.5.9'], ['1.6.0', '1.5.10'], ['2.0.0', '1.99.99']]) { assert.ok(isNewer(a, b)); assert.ok(!isNewer(b, a)) }
  for (const [a, b] of [['1.5.1', '1.5.1'], [null, '1.5.1'], ['v2', '1.0.0'], ['2.0', '1.0.0']]) assert.ok(!isNewer(a, b))
})
test('a page can act as an older copy, to try the notice', () => { assert.equal(actsAs('?as=1.5.0', '1.5.1'), '1.5.0'); for (const no of ['', '?as=', '?as=<b>', '?other=1']) assert.equal(actsAs(no, '1.5.1'), '1.5.1') })
test('only what is newer than this copy and released is news', () => {
  const news = newsSince(LOG, '1.5.2', '1.6.0'); assert.deepEqual(news.map(n => [n.version, n.date]), [['1.6.0', 'March 1, 2027'], ['1.5.10', 'February 2, 2027']])
  assert.deepEqual(news[0].lines[0], [{ text: 'A new look. ' }, { text: 'What it does', url: 'https://github.com/lanternbeam/lanternbeam/blob/v1.6.0/docs/new.md' }])
  assert.deepEqual(news[0].lines[1].map(p => p.url), [undefined, 'https://example.com/a', undefined, undefined], 'only secure links')
  assert.deepEqual(newsSince(LOG, '1.5.2', '1.5.10').map(n => n.version), ['1.5.10']); assert.deepEqual(newsSince('', '1.5.2', '1.6.0'), [])
})
test('the steps and the text for an assistant name the versions and ask before anything goes online', () => {
  assert.match(stepsTo('1.6.0', '1.5.2', '1.6.0').join(' '), /“Lanternbeam 1\.6\.0 is available”/); const p = promptFor('1.5.2', '1.6.0')
  assert.match(p, /from version 1\.5\.2 to version 1\.6\.0/); assert.match(p, /npm run update -- --to 1\.6\.0/); assert.match(p, /until I say yes/); assert.match(p, /Never ask me for a password/)
  const back = stepsTo('1.5.0', '1.5.2', '1.6.0').join(' '); assert.match(back, /type 1\.5\.0/); assert.match(back, /“Go back to Lanternbeam 1\.5\.0”/); assert.match(promptFor('1.5.2', '1.5.0'), /take my copy back from version 1\.5\.2 to version 1\.5\.0/); assert.doesNotMatch(stepsTo('1.6.0', '1.5.2', '1.6.0').join(' '), /type/)
})

test('a version is named by what it means for this copy', () => { for (const [to, kind] of [['2.0.0', 'major'], ['1.6.0', 'minor'], ['1.5.3', 'fix'], ['1.5.2', 'same'], ['1.4.9', 'older'], ['0.9.0', 'older']]) assert.equal(kindOf(to, '1.5.2'), kind) })
const REFS = ['v1.5.2', 'v1.5.10', 'v1.6.0', 'v1.7.0', 'v2-beta'].map(v => `003dabc refs/tags/${v}`).join('\n') + '\n003dabc refs/heads/v9.9.9\n'
test('the list holds every release, newest first, and nothing that is not out', () => { assert.deepEqual(releases(REFS, '1.6.0'), ['1.6.0', '1.5.10', '1.5.2']); assert.deepEqual(releases('', '1.6.0'), ['1.6.0']) })

// GitHub's side: the newest release is where /releases/latest ends up.
function github(t, { version = '1.6.0', down = false } = {}) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push([url, init]); if (down) throw new Error('down'); const r = new Response(url.endsWith('.md') ? LOG : url.includes('info/refs') ? REFS : 'page'); Object.defineProperty(r, 'url', { value: url.endsWith('/latest') ? url.replace('latest', `tag/v${version}`) : url }); return r })
  return calls
}
test('the newest release and its log come from the project, and nothing is told about the home', async t => {
  const calls = github(t); assert.deepEqual(await newestRelease(), { version: '1.6.0', log: LOG, versions: ['1.6.0', '1.5.10', '1.5.2'] })
  assert.deepEqual(calls.map(c => c[0]), ['https://github.com/lanternbeam/lanternbeam/releases/latest', 'https://raw.githubusercontent.com/lanternbeam/lanternbeam/v1.6.0/CHANGELOG.md', 'https://github.com/lanternbeam/lanternbeam.git/info/refs?service=git-upload-pack'])
  for (const [, init] of calls) assert.deepEqual(init.headers, { 'User-Agent': 'Lanternbeam' })
})
test('GitHub is asked every 10 minutes at most, and a failed try keeps what was known', async t => {
  const H = 3600000, now = 1e12; assert.ok(isOld(null, now)); assert.ok(!isOld({ at: now - H / 7 }, now)); assert.ok(isOld({ at: now - H / 6 }, now)); assert.ok(!isOld({ at: now - H / 2, failed: true }, now)); assert.ok(isOld({ at: now - H, failed: true }, now))
  const calls = github(t, { down: true }), kept = []; const old = { version: '1.5.2', log: 'x', at: now - 20 * H }
  assert.deepEqual(await latest({ ...old, at: now }, k => kept.push(k), false, now), { ...old, at: now }); assert.equal(calls.length, 0)
  await latest({ ...old, at: now - 30000 }, k => kept.push(k), true, now); assert.equal(calls.length, 0, 'not twice within a minute'); await latest({ ...old, at: now - 61000 }, () => {}, true, now); assert.equal(calls.length, 1, 'someone asked to check')
  const r = await latest(old, async k => kept.push(k), false, now); assert.deepEqual(r, { version: '1.5.2', log: 'x', versions: [], at: now, failed: true }); assert.deepEqual(kept, [r])
})
test('only a signed-in administrator is told', async t => {
  let admin = false
  class Socket { constructor() { this.on = {}; setTimeout(() => this.say({ type: 'auth_required' })) } addEventListener(k, f) { this.on[k] = f } say(m) { this.on.message({ data: JSON.stringify(m) }) } close() {} send(raw) { const m = JSON.parse(raw); this.say(m.type === 'auth' ? { type: 'auth_ok' } : { id: m.id, type: 'result', success: true, result: { id: 'u1', is_admin: admin } }) } }
  t.mock.property(globalThis, 'WebSocket', Socket); const calls = github(t); let release = null
  const ok = { limit: async () => ({ success: true }) }, env = { HOME_ADDRESS: 'https://abc.ui.nabu.casa', LOGIN_LIMIT: ok, ACTIVITY_LIMIT: ok, ACTIVITY: { idFromName: n => n, get: () => ({ fetch: async (_, { body }) => { const m = JSON.parse(body); if (m.act === 'noteRelease') release = m.release; return Response.json({ release }) } }) } }
  const ask = token => worker.fetch(new Request('https://h.example/updates/read', { method: 'POST', headers: { Origin: 'https://h.example', 'Content-Type': 'application/json', ...token && { Authorization: 'Bearer tok' } }, body: '{}' }), env)
  assert.equal((await ask(false)).status, 401); assert.equal((await ask(true)).status, 403); assert.equal(calls.length, 0)
  admin = true; assert.deepEqual(await (await ask(true)).json(), { version: '1.6.0', log: LOG, versions: ['1.6.0', '1.5.10', '1.5.2'], failed: false }); assert.equal(calls.length, 3); await ask(true); assert.equal(calls.length, 3, 'the second visit uses what is kept')
})

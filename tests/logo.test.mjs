import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { fitted, HIGH, rememberedLogo, rememberLogo, WIDE } from '../public/logo.js'
import { Activity } from '../src/activity.mjs'
import { checkedLogo, MOST_LOGO } from '../src/logo.mjs'
import worker, { LONGEST } from '../src/worker.mjs'

const LOGO = { type: 'image/png', data: 'iVBORw0KGgo=' }

test('a logo keeps its shape and fits the corner', () => {
  assert.deepEqual(fitted(1000, 1000), [HIGH, HIGH]); assert.deepEqual(fitted(4000, 500), [WIDE, WIDE / 8]); assert.deepEqual(fitted(200, 400), [HIGH / 2, HIGH])
  assert.deepEqual(fitted(0, 0), [HIGH, HIGH], 'a drawing without a size'); assert.deepEqual(fitted(100000, 1), [WIDE, 1]); assert.deepEqual(fitted(100, 100, .5), [HIGH / 2, HIGH / 2])
})

test('a browser remembers only a real logo', () => {
  const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }
  assert.equal(rememberedLogo(store), null); rememberLogo(store, LOGO); assert.deepEqual(rememberedLogo(store), LOGO)
  rememberLogo(store, null); assert.equal(kept.size, 0)
  for (const v of ['{', '7', '{"type":"image/svg+xml","data":"PHN2Zz4="}', '{"type":"image/png","data":"<b>"}']) { kept.set('own-logo', v); assert.equal(rememberedLogo(store), null) }
  const closed = { getItem() { throw new Error('no') }, setItem() { throw new Error('no') }, removeItem() { throw new Error('no') } }
  assert.equal(rememberedLogo(closed), null); rememberLogo(closed, LOGO)
})

test('only a small PNG is kept', () => {
  assert.deepEqual(checkedLogo({ ...LOGO, more: 1 }), LOGO)
  for (const v of [undefined, null, 7, {}, { type: 'image/svg+xml', data: 'PHN2Zz4=' }, { type: 'image/png', data: 'PHN2Zz4=' }, { type: 'image/png', data: 'iVBORw0KGgo<script>' }, { type: 'image/png', data: 'iVBORw0KGgo' + 'A'.repeat(MOST_LOGO) }]) assert.equal(checkedLogo(v), null)
  assert.ok(LONGEST['/logo/save'] > MOST_LOGO)
})

function setup(t, admin) {
  const db = new DatabaseSync(':memory:'), kept = new Activity({ storage: { sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows.map(r => ({ ...r })) } } } } }), site = 'https://home.example.com'
  const env = { HOME_ADDRESS: 'https://abc.ui.nabu.casa', ACTIVITY_LIMIT: { limit: async () => ({ success: true }) }, ACTIVITY: { idFromName: n => n, get: () => ({ fetch: (url, init) => kept.fetch(new Request(url, init)) }) } }
  t.mock.property(globalThis, 'WebSocket', class {
    constructor() { this.on = {}; setTimeout(() => this.say({ type: 'auth_required' })) }
    say(m) { queueMicrotask(() => this.on.message({ data: JSON.stringify(m) })) }
    addEventListener(k, f) { this.on[k] = f }
    send(s) { const m = JSON.parse(s); this.say(m.type === 'auth' ? { type: m.access_token === 'good' ? 'auth_ok' : 'auth_invalid' } : { id: 1, success: true, result: { id: 'u', is_admin: admin } }) }
    close() {}
  })
  return async (path, body, token = 'good') => { const r = await worker.fetch(new Request(site + path, { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...token ? { Authorization: `Bearer ${token}` } : {} }, body: JSON.stringify(body) }), env); return { status: r.status, body: await r.json() } }
}

test('an administrator chooses a logo and goes back to the standard one', async t => {
  const ask = setup(t, true)
  assert.deepEqual((await ask('/logo/read', {})).body, { logo: null })
  assert.equal((await ask('/logo/save', { logo: LOGO })).status, 200); assert.deepEqual((await ask('/logo/read', {})).body, { logo: LOGO })
  assert.equal((await ask('/logo/save', {})).status, 400); assert.equal((await ask('/logo/save', { logo: { type: 'image/svg+xml', data: 'PHN2Zz4=' } })).status, 400)
  assert.equal((await ask('/logo/save', { logo: { type: 'image/png', data: 'iVBORw0KGgo' + 'A'.repeat(300001) } })).status, 200, 'a real picture fits')
  assert.equal((await ask('/logo/save', { logo: null })).status, 200); assert.deepEqual((await ask('/logo/read', {})).body, { logo: null })
  for (const token of ['', 'bad']) for (const act of ['read', 'save']) assert.equal((await ask(`/logo/${act}`, { logo: LOGO }, token)).status, 401)
})

test('someone who is not an administrator sees the logo but cannot change it', async t => {
  const ask = setup(t, false)
  assert.equal((await ask('/logo/read', {})).status, 200); assert.equal((await ask('/logo/save', { logo: null })).status, 403)
})

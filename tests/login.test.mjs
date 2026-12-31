import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../src/worker.mjs'

const HOME = 'https://abc.ui.nabu.casa', FLOW = 'a'.repeat(32), site = 'https://home.example.com'
const env = (more = {}) => ({ HOME_ADDRESS: HOME, LOGIN_LIMIT: { limit: async () => ({ success: true }) }, ...more })
const ask = (body, e = env(), headers = {}) => worker.fetch(new Request(site + '/login', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), e)
const me = { username: 'ann', password: 'x' }

// Answers calls to Home Assistant in order and records them.
function home(t, ...answers) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push([url, init.body]); const [status, data] = answers.shift(); return new Response(JSON.stringify(data), { status }) })
  return calls
}
const begun = [200, { type: 'form', flow_id: FLOW, step_id: 'init' }], entry = [200, { type: 'create_entry', result: 'code1' }], token = [200, { access_token: 'a', refresh_token: 'r', expires_in: 1800, token_type: 'Bearer', extra: 1 }]

test('a right password gives a login, and only then the address', async t => {
  const calls = home(t, begun, entry, token), r = await ask(me), body = await r.json()
  assert.equal(r.status, 200); assert.equal(r.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(body.login, { access_token: 'a', refresh_token: 'r', expires_in: 1800, token_type: 'Bearer', hassUrl: HOME, clientId: site + '/' })
  assert.ok(calls.every(c => c[0].startsWith(HOME + '/auth/')))
})

test('a wrong password, a blocked account and an unreachable home never show the address', async t => {
  for (const [answers, status] of [[[begun, [200, { type: 'form', step_id: 'init', errors: { base: 'invalid_auth' } }]], 401], [[begun, [403, { message: 'Login blocked' }]], 403], [[[502, {}]], 502]]) {
    const m = home(t, ...answers), r = await ask(me), text = await r.text()
    assert.equal(r.status, status); assert.doesNotMatch(text, /nabu/); assert.ok(m.length); t.mock.restoreAll()
  }
})

test('a two-step account asks for its code, then signs in', async t => {
  home(t, begun, [200, { type: 'form', step_id: 'mfa' }])
  assert.deepEqual(await (await ask(me)).json(), { flow: FLOW, whole: false }); t.mock.restoreAll()
  home(t, [200, { type: 'form', step_id: 'mfa', errors: { base: 'invalid_code' } }])
  assert.equal((await ask({ flow: FLOW, code: '000000' })).status, 401); t.mock.restoreAll()
  const calls = home(t, entry, token)
  assert.ok((await (await ask({ flow: FLOW, code: '123 456' })).json()).login)
  assert.equal(JSON.parse(calls[0][1]).code, '123456')
})

test('other sites, bad input, too many tries and a missing address send nothing to Home Assistant', async t => {
  const calls = home(t)
  assert.equal((await ask(me, env(), { Origin: 'https://evil.com' })).status, 403)
  assert.equal((await ask({ flow: '../token', code: '1' })).status, 400)
  assert.equal((await ask({ username: 'ann' })).status, 400)
  assert.equal((await ask(me, env({ LOGIN_LIMIT: { limit: async () => ({ success: false }) } }))).status, 429)
  assert.equal((await ask(me, env({ HOME_ADDRESS: undefined }))).status, 503)
  assert.equal(calls.length, 0)
})

test('an authenticator code goes with the name and password, in one new sign-in', async t => {
  const mfa = [200, { type: 'form', step_id: 'mfa', description_placeholders: { mfa_module_id: 'totp' } }]
  home(t, begun, mfa)
  assert.deepEqual(await (await ask(me)).json(), { flow: FLOW, whole: true }); t.mock.restoreAll()
  const calls = home(t, begun, mfa, entry, token)
  assert.ok((await (await ask({ ...me, flow: 'b'.repeat(32), code: '123 456' })).json()).login)
  assert.equal(calls[2][0], `${HOME}/auth/login_flow/${FLOW}`); assert.equal(JSON.parse(calls[2][1]).code, '123456')
})

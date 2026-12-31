import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { limiter, readHeaders, site } from '../server.mjs'

// Node's own fetch changes some headers, so requests are made by hand.
const ask = (port, path, { method = 'GET', headers = {}, body } = {}) => new Promise((done, failed) => {
  const r = request({ port, path, method, headers }, res => { const parts = []; res.on('data', p => parts.push(p)); res.on('end', () => done({ status: res.statusCode, headers: res.headers, text: Buffer.concat(parts).toString() })) })
  r.on('error', failed); r.end(body)
})
async function open(t, more = {}) {
  const server = site({ home: 'https://abc.ui.nabu.casa', ...more })
  await new Promise(done => server.listen(0, done)); t.after(() => { server.close(); server.closeAllConnections() })
  return server.address().port
}
const login = (origin, more = {}) => ({ method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...more }, body: '{}' })

test('the site is served with the same headers as on Cloudflare, and nothing outside it', async t => {
  const port = await open(t), page = await ask(port, '/')
  assert.equal(page.status, 200); assert.match(page.text, /<title>Lanternbeam/); assert.match(page.headers['content-security-policy'], /default-src 'none'/); assert.equal(page.headers['x-frame-options'], 'DENY')
  assert.match((await ask(port, '/app.js')).headers['content-type'], /javascript/); assert.match((await ask(port, '/fonts/hanken-grotesk.woff2')).headers['cache-control'], /immutable/)
  assert.match((await ask(port, '/command/')).text, /\/command\/app\.js/); assert.equal((await ask(port, '/command/art/house.webp')).headers['content-type'], 'image/webp')
  assert.equal((await ask(port, '/', { headers: { 'If-None-Match': page.headers.etag } })).status, 304)
  for (const path of ['/_headers', '/../package.json', '/%2e%2e/package.json', '/../src/worker.mjs', '/nothing']) assert.equal((await ask(port, path)).status, 404, path)
})

test('only this site itself can use the sign-in, with or without a proxy in front', async t => {
  const port = await open(t), host = `localhost:${port}`
  assert.equal((await ask(port, '/login', login(`http://${host}`, { Host: host }))).status, 400, 'reaches the check of the fields'); assert.equal((await ask(port, '/login', login('https://evil.com', { Host: host }))).status, 403)
  assert.equal((await ask(port, '/login', login('https://evil.com', { Host: host, 'X-Forwarded-Host': 'evil.com', 'X-Forwarded-Proto': 'https' }))).status, 403, 'a proxy is not believed unless it was turned on')
  const behind = await open(t, { trustProxy: true })
  assert.equal((await ask(behind, '/login', login('https://home.example.com', { Host: 'home.example.com', 'X-Forwarded-Proto': 'https' }))).status, 400)
  assert.equal((await ask(port, '/login', { ...login(`http://${host}`, { Host: host }), body: 'x'.repeat(140000) })).status, 413)
})

test('tries are limited for each visitor and start over after a minute', async () => {
  let t = 0; const { limit } = limiter(2, 60000, () => t), go = async key => (await limit({ key })).success
  assert.deepEqual([await go('a'), await go('a'), await go('a'), await go('b')], [true, true, false, true]); t = 60000; assert.equal(await go('a'), true)
})

test('header rules match by path', () => {
  const of = readHeaders('/*\n  A: 1\n\n/fonts/*.woff2\n  B: x: y\n')
  assert.deepEqual(of('/'), { A: '1' }); assert.deepEqual(of('/fonts/a.woff2'), { A: '1', B: 'x: y' })
})

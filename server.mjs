// Runs the same site without Cloudflare, on any computer with Node 24 or in Docker. It needs no other packages.
// HOME_ADDRESS is required. PORT, DATA (a folder for the kept choices and visits) and TRUST_PROXY are optional: see docs/docker.md.
import { homeAddress } from './src/address.mjs'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import worker, { Activity } from './src/worker.mjs'
import { MOST_PLAN } from './src/map.mjs'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' }
const MOST = 131072

// public/_headers, the file Cloudflare reads, so both ways of running send the same headers.
export function readHeaders(text) {
  const rules = []
  for (const line of text.split('\n')) {
    if (/^\S/.test(line)) rules.push({ path: new RegExp(`^${line.trim().split('*').map(p => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), headers: {} })
    else if (line.includes(':')) { const at = line.indexOf(':'); rules.at(-1).headers[line.slice(0, at).trim()] = line.slice(at + 1).trim() }
  }
  return path => Object.assign({}, ...rules.filter(r => r.path.test(path)).map(r => r.headers))
}

// Every file is read once at the start, so no address can reach outside the folder.
function readSite(folder) {
  const files = new Map(), headers = readHeaders(readFileSync(join(folder, '_headers'), 'utf8'))
  for (const e of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || e.name === '_headers') continue
    const full = join(e.parentPath, e.name), path = full.slice(folder.length).replaceAll('\\', '/').replace(/^\/?/, '/'), body = readFileSync(full)
    const file = { body, headers: { 'Content-Type': TYPES[extname(e.name)] || 'application/octet-stream', ETag: `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`, 'Cache-Control': 'public, max-age=0, must-revalidate', ...headers(path) } }
    files.set(path, file); if (e.name === 'index.html') files.set(path.slice(0, -10), file)
  }
  return files
}

// Counts tries in memory. A restart starts over.
export function limiter(limit, period = 60000, now = Date.now) {
  const seen = new Map()
  return { limit: async ({ key }) => {
    const t = now()
    if (seen.size > 5000) for (const [k, v] of seen) if (t - v.start >= period) seen.delete(k)
    let at = seen.get(key)
    if (!at || t - at.start >= period) seen.set(key, at = { start: t, n: 0 })
    return { success: ++at.n <= limit }
  } }
}

function keeper(file) {
  const db = new DatabaseSync(file), kept = new Activity({ storage: { sql: { exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return { toArray: () => rows.map(r => ({ ...r })) } } } } })
  return { idFromName: n => n, get: () => ({ fetch: (url, init) => kept.fetch(new Request(url, init)) }), close: () => db.close() }
}

export function site({ home, data, trustProxy = false }) {
  const files = readSite(fileURLToPath(new URL('./public', import.meta.url))), store = keeper(data ? join(data, 'lanternbeam.db') : ':memory:')
  const env = { HOME_ADDRESS: home, LOGIN_LIMIT: limiter(8), ACTIVITY_LIMIT: limiter(60), ACTIVITY: store }
  const server = createServer(async (req, res) => {
    try {
      const first = name => trustProxy && String(req.headers[name] || '').split(',').at(-1).trim() || '', path = req.url.split('?')[0], file = files.get(path)
      if (file && ['GET', 'HEAD'].includes(req.method)) {
        const same = req.headers['if-none-match'] === file.headers.ETag
        res.writeHead(same ? 304 : 200, file.headers); return res.end(same || req.method === 'HEAD' ? undefined : file.body)
      }
      const parts = []; let size = 0
      for await (const part of req) { size += part.length; if (size > (path === '/plan/save' ? MOST_PLAN + 200 : MOST)) { res.writeHead(413, { Connection: 'close' }); return res.end() } parts.push(part) }
      // The visitor's address comes from the connection, never from what the visitor sends.
      const headers = new Headers({ 'CF-Connecting-IP': first('x-forwarded-for') || req.socket.remoteAddress || '' })
      for (const name of ['origin', 'content-type', 'authorization']) if (req.headers[name]) headers.set(name, req.headers[name])
      const url = new URL(req.url, `${first('x-forwarded-proto') === 'https' ? 'https' : 'http'}://${first('x-forwarded-host') || req.headers.host}`)
      const reply = await worker.fetch(new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(parts) }), env)
      res.writeHead(reply.status, Object.fromEntries(reply.headers)); res.end(Buffer.from(await reply.arrayBuffer()))
    } catch { if (!res.headersSent) res.writeHead(400); res.end() }
  })
  server.on('close', () => store.close())
  return server
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { HOME_ADDRESS, PORT = '8080', DATA = './data', TRUST_PROXY } = process.env
  const home = homeAddress(HOME_ADDRESS)
  if (!home) { console.error('Set HOME_ADDRESS to your Nabu Casa address, like https://abcdef123.ui.nabu.casa'); process.exit(1) }
  mkdirSync(DATA, { recursive: true })
  const server = site({ home, data: DATA, trustProxy: TRUST_PROXY === '1' })
  server.listen(Number(PORT), () => console.log(`Lanternbeam is running on port ${PORT}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(() => process.exit(0)); server.closeAllConnections() })
}

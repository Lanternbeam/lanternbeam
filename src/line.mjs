// Home Assistant ends a sign-in when its steps arrive from different addresses, and two requests from Cloudflare can. So every step of one sign-in goes over one connection.
// Outside Cloudflare there is only one address, and ordinary requests are used.
const ordinary = home => ({
  async post(path, type, body) {
    const reply = await fetch(home + path, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': type }, body })
    return { status: reply.status, data: await reply.json().catch(() => null) }
  },
  close() {},
})

const MOST = 65536
const joined = (a, b) => { const all = new Uint8Array(a.length + b.length); all.set(a); all.set(b, a.length); return all }
const inTime = (work, ms = 15000) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error('Too slow')), ms) })]).finally(() => clearTimeout(t)) }

// Speaks plain HTTP/1.1 over a socket that is already open.
export function overSocket(socket, host) {
  const writer = socket.writable.getWriter(), reader = socket.readable.getReader(), read = new TextDecoder()
  let have = new Uint8Array()
  const more = async () => { const { value, done } = await reader.read(); if (done) throw new Error('Closed early'); have = joined(have, value); if (have.length > MOST) throw new Error('Too long') }
  const take = async n => { while (have.length < n) await more(); const part = have.slice(0, n); have = have.slice(n); return part }
  const line = async () => { for (;;) { const at = have.indexOf(10); if (at >= 0) return read.decode(await take(at + 1)).trimEnd(); await more() } }
  const answer = async () => {
    const status = Number((await line()).match(/^HTTP\/1\.[01] (\d{3})/)?.[1]), headers = {}
    if (!status) throw new Error('Not HTTP')
    for (let l; (l = await line());) { const at = l.indexOf(':'); headers[l.slice(0, at).toLowerCase()] = l.slice(at + 1).trim() }
    if (status < 200) return answer()
    let body = new Uint8Array()
    if (/chunked/i.test(headers['transfer-encoding'])) for (;;) {
      const size = parseInt(await line(), 16)
      if (!(size >= 0 && size <= MOST)) throw new Error('Bad length')
      if (!size) { while (await line()); break }
      body = joined(body, await take(size)); await take(2)
    } else {
      const size = Number(headers['content-length'] ?? 0)
      if (!(size >= 0 && size <= MOST)) throw new Error('Bad length')
      body = await take(size)
    }
    try { return { status, data: JSON.parse(read.decode(body)) } } catch { return { status, data: null } }
  }
  return {
    async post(path, type, body) {
      const bytes = new TextEncoder().encode(body)
      return inTime((async () => {
        await writer.write(joined(new TextEncoder().encode(`POST ${path} HTTP/1.1\r\nHost: ${host}\r\nContent-Type: ${type}\r\nContent-Length: ${bytes.length}\r\nAccept: application/json\r\nAccept-Encoding: identity\r\n\r\n`), bytes))
        return answer()
      })())
    },
    close() { Promise.resolve(socket.close()).catch(() => {}) },
  }
}

export async function openLine(home) {
  let connect
  try { ({ connect } = await import('cloudflare:sockets')) } catch { return ordinary(home) }
  const host = new URL(home).hostname, socket = connect({ hostname: host, port: 443 }, { secureTransport: 'on' })
  try { await inTime(socket.opened, 8000); return overSocket(socket, host) } catch { Promise.resolve(socket.close()).catch(() => {}); return ordinary(home) }
}

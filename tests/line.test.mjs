import test from 'node:test'
import assert from 'node:assert/strict'
import { overSocket } from '../src/line.mjs'

// A socket that answers each request with the next text, in small pieces.
function socket(...answers) {
  const sent = [], back = new TransformStream(), out = back.writable.getWriter(), bytes = new TextEncoder()
  const writable = new WritableStream({ write(chunk) { sent.push(new TextDecoder().decode(chunk)); const a = bytes.encode(answers.shift()); (async () => { for (let i = 0; i < a.length; i += 7) await out.write(a.slice(i, i + 7)) })() } })
  return { sent, writable, readable: back.readable, close: async () => {} }
}

test('sends several requests over one connection and reads both kinds of answer', async () => {
  const s = socket('HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 11\r\n\r\n{"a":"é"}\n', 'HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 400 Bad\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n{"b":\r\n2\r\n2}\r\n0\r\n\r\n')
  const line = overSocket(s, 'abc.ui.nabu.casa')
  assert.deepEqual(await line.post('/x', 'application/json', '{"n":"é"}'), { status: 200, data: { a: 'é' } })
  assert.deepEqual(await line.post('/y', 'text/plain', ''), { status: 400, data: { b: 2 } })
  assert.match(s.sent[0], /^POST \/x HTTP\/1\.1\r\nHost: abc\.ui\.nabu\.casa\r\n/); assert.match(s.sent[0], /Content-Length: 10\r\n/)
})

test('an answer that is not HTTP or is far too long is refused', async () => {
  await assert.rejects(overSocket(socket('hello\r\n\r\n'), 'h').post('/', 't', ''))
  await assert.rejects(overSocket(socket('HTTP/1.1 200 OK\r\nContent-Length: 99999999\r\n\r\n'), 'h').post('/', 't', ''))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { ask, downsample, listen, packet, run, wordsFor } from '../public/command/assist.js'

// A connection whose answers the test gives by hand.
function line() {
  const sent = [], bytes = [], on = {}; let tell, ended = 0
  return { sent, bytes, get ended() { return ended }, tell: (type, data = {}) => tell({ type, data }), drop: () => on.disconnected?.forEach(f => f()), socket: { readyState: 1, send: b => bytes.push(b) },
    addEventListener: (k, f) => { (on[k] ||= new Set()).add(f) }, removeEventListener: (k, f) => on[k]?.delete(f), subscribeMessage: async (f, m, o) => { tell = f; sent.push([m, o]); return () => { ended++ } } }
}
const soon = () => new Promise(r => setTimeout(r, 5))

test('sound becomes 16 kHz whatever the microphone runs at, across pieces', () => {
  let rest, total = 0; for (let i = 0; i < 10; i++) { const r = downsample(new Float32Array(4410).fill(.5), 44100, rest); rest = r.rest; total += r.out.length; assert.ok(r.out.every(v => v === 16383)) }
  assert.ok(Math.abs(total - 16000) <= 2, String(total)); assert.equal(downsample(new Float32Array([2, -2]), 16000).out.join(), '32767,-32768')
  assert.deepEqual([...packet(3, new Int16Array([1, -2]))], [3, 1, 0, 254, 255]); assert.deepEqual([...packet(3)], [3])
})

test('speech waits for Home Assistant, is sent with its number, and gives the words', async () => {
  const c = line(); let give, stopped = 0; const job = listen(c, { mic: { start: f => { give = f }, stop: () => { stopped++ } } })
  assert.deepEqual(c.sent[0], [{ type: 'assist_pipeline/run', start_stage: 'stt', end_stage: 'stt', input: { sample_rate: 16000 } }, { resubscribe: false }])
  give(new Float32Array(160), 16000); assert.equal(c.bytes.length, 0); c.tell('run-start', { runner_data: { stt_binary_handler_id: 7 } }); c.tell('stt-start'); assert.equal(c.bytes[0][0], 7); assert.equal(c.bytes[0].length, 321)
  job.finish(); assert.deepEqual([...c.bytes.at(-1)], [7]); assert.ok(stopped); give(new Float32Array(160), 16000); assert.equal(c.bytes.length, 2, 'nothing is sent after the end')
  c.tell('stt-end', { stt_output: { text: ' lights on ' } }); c.tell('run-end'); assert.equal(await job.heard, 'lights on'); await soon(); assert.equal(c.ended, 1)
})

test('a blocked microphone, silence and a lost connection end the listening', async () => {
  const blocked = listen(line(), { mic: { start: async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }) }, stop() {} } }); await assert.rejects(blocked.heard, { name: 'NotAllowedError' })
  const c = line(), quiet = listen(c, { mic: { start() {}, stop() {} } }); c.tell('run-start', { runner_data: { stt_binary_handler_id: 1 } }); c.tell('run-end'); await assert.rejects(quiet.heard, { code: 'stt-no-text-recognized' })
  const d = line(); let off = 0; const lost = listen(d, { mic: { start() {}, stop() { off++ } } }); d.drop(); await assert.rejects(lost.heard, { code: 'closed' }); assert.ok(off)
})

test('an answer keeps the conversation going, and survives failing speech', async () => {
  const c = line(), job = ask(c, { text: 'hi', pipeline: 'p', conversation: 'k', speak: true }); assert.deepEqual(c.sent[0][0], { type: 'assist_pipeline/run', start_stage: 'intent', end_stage: 'tts', input: { text: 'hi' }, pipeline: 'p', conversation_id: 'k' })
  c.tell('intent-end', { intent_output: { conversation_id: 'n', response: { response_type: 'action_done', speech: { plain: { speech: 'Done it' } } } } }); c.tell('tts-end', { tts_output: { url: '/api/tts_proxy/a.mp3' } }); c.tell('run-end')
  assert.deepEqual(await job.answer, { reply: 'Done it', conversation: 'n', sound: '/api/tts_proxy/a.mp3', more: false, ok: true })
  const d = line(), half = ask(d, { text: 'hi', speak: true }); d.tell('intent-end', { intent_output: { response: { speech: { plain: { speech: 'Yes' } } } } }); d.tell('error', { code: 'tts-failed', message: 'x' }); assert.equal((await half.answer).reply, 'Yes')
})

test('errors are said in plain words', async () => {
  const c = line(), r = run(c, {}); c.tell('error', { code: 'pipeline-not-found', message: 'x' }); const e = await r.done.catch(x => x); assert.match(wordsFor(e), /Choose another in Settings/); assert.match(wordsFor({ message: 'odd' }), /odd/)
})

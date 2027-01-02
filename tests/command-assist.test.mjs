import test from 'node:test'
import assert from 'node:assert/strict'
import { ask, run, wordsFor } from '../public/command/assist.js'

// A connection whose answers the test gives by hand.
function line() {
  const sent = [], on = {}; let tell, ended = 0
  return { sent, get ended() { return ended }, tell: (type, data = {}) => tell({ type, data }), drop: () => on.disconnected?.forEach(f => f()),
    addEventListener: (k, f) => { (on[k] ||= new Set()).add(f) }, removeEventListener: (k, f) => on[k]?.delete(f), subscribeMessage: async (f, m, o) => { tell = f; sent.push([m, o]); return () => { ended++ } } }
}
const soon = () => new Promise(r => setTimeout(r, 5))

test('an answer keeps the conversation going, and survives failing speech', async () => {
  const c = line(), job = ask(c, { text: 'hi', pipeline: 'p', conversation: 'k', speak: true }); assert.deepEqual(c.sent[0][0], { type: 'assist_pipeline/run', start_stage: 'intent', end_stage: 'tts', input: { text: 'hi' }, pipeline: 'p', conversation_id: 'k' })
  c.tell('intent-end', { intent_output: { conversation_id: 'n', response: { response_type: 'action_done', speech: { plain: { speech: 'Done it' } } } } }); c.tell('tts-end', { tts_output: { url: '/api/tts_proxy/a.mp3' } }); c.tell('run-end')
  assert.deepEqual(await job.answer, { reply: 'Done it', conversation: 'n', sound: '/api/tts_proxy/a.mp3', more: false, ok: true })
  const d = line(), half = ask(d, { text: 'hi', speak: true }); d.tell('intent-end', { intent_output: { response: { speech: { plain: { speech: 'Yes' } } } } }); d.tell('error', { code: 'tts-failed', message: 'x' }); assert.equal((await half.answer).reply, 'Yes')
})

test('errors are said in plain words', async () => {
  const c = line(), r = run(c, {}); c.tell('error', { code: 'pipeline-not-found', message: 'x' }); const e = await r.done.catch(x => x); assert.match(wordsFor(e), /Choose another in Settings/); assert.match(wordsFor({ message: 'odd' }), /odd/)
})

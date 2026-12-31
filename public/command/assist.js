// Talks to Home Assistant's own assistant (Assist) over the connection that is already signed in. It runs in two steps, first speech to text and then the answer, so the words can be checked in between.
// https://developers.home-assistant.io/docs/voice/pipelines/
export const RATE = 16000
const WAIT = 45000

// 16-bit samples at 16 kHz, which is what Assist takes. Each output sample is the average of the input it covers. Gives back what was left over for the next piece.
export function downsample(input, from, rest = new Float32Array()) {
  const all = new Float32Array(rest.length + input.length); all.set(rest); all.set(input, rest.length)
  const step = from / RATE, n = Math.floor(all.length / step), out = new Int16Array(n)
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)); let sum = 0
    for (let k = a; k < b; k++) sum += all[k]
    const v = Math.max(-1, Math.min(1, sum / (b - a))); out[i] = v < 0 ? v * 32768 : v * 32767
  }
  return { out, rest: all.slice(Math.floor(n * step)) }
}
// One byte says which speech this is, then the samples, low byte first.
export function packet(handler, samples = new Int16Array()) {
  const bytes = new Uint8Array(1 + samples.length * 2), view = new DataView(bytes.buffer); bytes[0] = handler
  samples.forEach((v, i) => view.setInt16(1 + i * 2, v, true))
  return bytes
}

const SAYS = {
  'stt-no-text-recognized': 'I didn’t catch that. Try again.', 'no-speech': 'I didn’t hear anything. Try again.', 'stt-provider-missing': 'This assistant has no speech to text. Type your command instead.', 'stt-provider-unsupported-metadata': 'This assistant can’t take speech from here. Type your command instead.',
  'stt-stream-failed': 'Speech to text failed. Try again or type your command.', 'intent-not-supported': 'This assistant can’t answer in this language.', 'pipeline-not-found': 'That assistant no longer exists. Choose another in Settings.', timeout: 'Home Assistant took too long to answer.', closed: 'The connection dropped. Try again.', unauthorized: 'Your account may not use the assistant.',
}
export const wordsFor = e => SAYS[e?.code] || (e?.message ? `The assistant could not do that: ${e.message}` : 'The assistant could not do that.')
const failure = (code, message = '') => Object.assign(new Error(message || code), { code })

// Runs part of a pipeline. on(type, data) hears every event. The promise ends with the run.
export function run(conn, message, on = () => {}) {
  let end, stop, over = false
  const done = new Promise((yes, no) => {
    let timer
    const lost = () => finish(no, failure('closed'))
    const finish = (how, value) => { if (over) return; over = true; clearTimeout(timer); conn.removeEventListener('disconnected', lost); how(value); ready.then(u => u?.()).catch(() => {}) }
    stop = () => finish(no, failure('stopped')); end = () => finish(yes)
    timer = setTimeout(() => finish(no, failure('timeout')), WAIT); conn.addEventListener('disconnected', lost)
    const ready = Promise.resolve(conn.subscribeMessage(e => {
      if (over) return
      on(e.type, e.data || {})
      if (e.type === 'error') finish(no, failure(e.data?.code, e.data?.message))
      else if (e.type === 'run-end') end()
    }, { type: 'assist_pipeline/run', ...message }, { resubscribe: false }))
    ready.catch(e => finish(no, failure(e?.code, e?.message)))
  })
  return { done, stop }
}

// Listens until Home Assistant hears the end of the sentence. mic gives samples to the function it is started with.
export function listen(conn, { mic, pipeline, on = () => {} }) {
  let handler = null, waiting = [], rest, heard = '', ended = false
  const send = bytes => { if (conn.socket?.readyState === 1) conn.socket.send(bytes) }
  const finish = () => { if (ended) return; ended = true; mic.stop(); if (handler !== null) send(packet(handler)) }
  const work = run(conn, { start_stage: 'stt', end_stage: 'stt', input: { sample_rate: RATE }, ...pipeline ? { pipeline } : {} }, (type, data) => {
    on(type, data)
    if (type === 'run-start') handler = data.runner_data?.stt_binary_handler_id ?? null
    else if (type === 'stt-start') { waiting.forEach(s => send(packet(handler, s))); waiting = null; if (ended) send(packet(handler)) }
    else if (type === 'stt-vad-end') { ended = true; mic.stop() }
    else if (type === 'stt-end') heard = String(data.stt_output?.text || '').trim()
  })
  const started = mic.start((samples, rate) => {
    if (ended) return
    const piece = downsample(samples, rate, rest); rest = piece.rest
    if (waiting) waiting.push(piece.out); else send(packet(handler, piece.out))
  })
  const failed = new Promise((_, no) => Promise.resolve(started).catch(e => { no(e); work.stop() }))
  return {
    finish, stop: () => { ended = true; mic.stop(); work.stop() },
    heard: Promise.race([work.done, failed]).then(() => { if (!heard) throw failure('stt-no-text-recognized'); return heard }).finally(() => { ended = true; mic.stop() }),
  }
}

// Sends words and gives back the answer, the conversation to go on with, and the spoken answer's address.
export function ask(conn, { text, pipeline, conversation, speak }) {
  const got = { reply: '', conversation: conversation || null, sound: null, more: false, ok: true }
  const work = run(conn, { start_stage: 'intent', end_stage: speak ? 'tts' : 'intent', input: { text }, ...pipeline ? { pipeline } : {}, ...conversation ? { conversation_id: conversation } : {} }, (type, data) => {
    if (type === 'intent-end') {
      const o = data.intent_output || {}
      got.reply = o.response?.speech?.plain?.speech || ''; got.ok = o.response?.response_type !== 'error'; got.conversation = o.conversation_id || got.conversation; got.more = o.continue_conversation === true
    } else if (type === 'tts-end') got.sound = data.tts_output?.url || null
  })
  // An answer that could not be spoken is still an answer.
  return { stop: work.stop, answer: work.done.then(() => got, e => { if (got.reply && e.code !== 'stopped') return got; throw e }) }
}

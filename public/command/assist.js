// Talks to Home Assistant's own assistant (Assist) over the connection that is already signed in. Commands are typed. The answer can be read out loud.
// https://developers.home-assistant.io/docs/voice/pipelines/
const WAIT = 45000

const SAYS = {
  'intent-not-supported': 'This assistant can’t answer in this language.', 'pipeline-not-found': 'That assistant no longer exists. Choose another in Settings.', timeout: 'Home Assistant took too long to answer.', closed: 'The connection dropped. Try again.', unauthorized: 'Your account may not use the assistant.',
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

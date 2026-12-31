// The microphone. It is only on between start and stop, and the browser asks for permission the first time.
export function microphone(level = () => {}) {
  let stream, context, off = false
  return {
    async start(give) {
      off = false
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no microphone'), { code: 'mic-missing' })
      const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      // Stopped while the browser was still asking.
      if (off) { s.getTracks().forEach(t => t.stop()); return }
      stream = s; const c = context = new AudioContext()
      await c.audioWorklet.addModule('/command/mic-worklet.js')
      if (off) return
      const node = new AudioWorkletNode(c, 'mic'), rate = c.sampleRate
      node.port.onmessage = ({ data }) => { let sum = 0; for (const v of data) sum += v * v; level(Math.min(1, Math.sqrt(sum / data.length) * 7)); give(data, rate) }
      // A node only runs when it leads somewhere. This one stays silent.
      c.createMediaStreamSource(s).connect(node).connect(c.destination)
      await c.resume()
    },
    stop() { off = true; stream?.getTracks().forEach(t => t.stop()); context?.close().catch(() => {}); stream = context = null; level(0) },
  }
}
export const micWords = e => e?.code === 'mic-missing' || e?.name === 'NotFoundError' ? 'No microphone was found. Type your command instead.' : e?.name === 'NotAllowedError' ? 'The microphone is blocked for this page. Allow it in the browser’s site settings, or type your command.' : null

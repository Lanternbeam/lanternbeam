// Gathers about 1/20 of a second of sound and hands it to the page.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.have = []; this.count = 0 }
  process([input]) {
    if (input[0]) { this.have.push(input[0].slice()); this.count += input[0].length }
    if (this.count >= sampleRate / 20) {
      const all = new Float32Array(this.count); let at = 0
      for (const p of this.have) { all.set(p, at); at += p.length }
      this.port.postMessage(all, [all.buffer]); this.have = []; this.count = 0
    }
    return true
  }
}
registerProcessor('mic', Mic)

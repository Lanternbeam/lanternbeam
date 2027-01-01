// The view in the middle of the dashboard: the base of the Rebels in the forest, or the city of the Empire. It shows real things: as large a share of the windows is lit as of the lights at home, it is day or night as outside, and the weather is the weather report's.
// The dish of the base, or the blade on the tower, shows what the assistant is doing. It has the same handles as core.js: set, level, calm and show, and `home` for the lights and the sky.
import { SIZE, cover, scene, tell } from '/wizard/scene.js'
import { FOLDER } from '/galaxy/art.js'
const TAU = Math.PI * 2
// Light of the ring or blade, searching, answering.
const MOOD = { idle: [.25, 0, 0], listening: [1, .3, 0], thinking: [.6, 1, 0], speaking: [.85, 0, 1], error: [.12, 0, 0], off: [0, 0, 0] }
// Where things are in each picture, in its own pixels of SIZE. ring: middle, half width and half height. lights: searchlights, and which way they lean. lake: from where down the ground only mirrors the windows. lanes: paths of ships far off, each from, over and to, with a size.
const VIEWS = {
  accord: { name: 'forest', at: [.5, .5], lake: 800, ring: [775, 376, 137, 127], ink: '150 205 255', lanes: [], fleet: [] },
  bastion: { name: 'city', at: [.5, .12], lake: Infinity, blade: [768, 110, 466], ink: '255 60 42', lights: [[380, 752, 1], [1420, 560, -1]], lanes: [[[-40, 250], [420, 210], [1580, 330], 1], [[1580, 200], [900, 120], [-40, 160], .8], [[-40, 700], [700, 640], [1580, 720], 1.1]], fleet: ['255 120 100', '235 238 242'] },
}
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647

export function drawCoreFor(side, canvas) {
  const V = VIEWS[side], g = canvas.getContext('2d'), roll = dice(side === 'bastion' ? 23 : 7), draw = scene(V.name, V.at, { folder: FOLDER, lake: V.lake })
  const drops = Array.from({ length: 130 }, () => [roll(), roll(), .5 + roll() * .8]), ships = V.lanes.flatMap((lane, i) => Array.from({ length: side === 'bastion' ? 5 : 13 }, () => ({ lane, at: roll(), pace: (.012 + roll() * .01) * (i % 2 ? 1.2 : 1), off: (roll() - .5) * 16, ink: V.fleet[roll() < .7 ? 0 : 1], size: (.8 + roll() * .9) * lane[3] })))
  let w = 0, h = 0, dpr = 1, state = 'off', level = 0, shown = 0, mood = [...MOOD.off], calm = false, seen = true, frame = 0, last = 0, turn = 0, view = { share: 0, night: new Date().getHours() < 7 || new Date().getHours() > 18, icon: '' }, fit = { k: 1, x: 0, y: 0 }
  let still = null, was = null, fade = 1, asked = 0, told = false
  const rgb = (c, a = 1) => `rgb(${c} / ${Math.max(0, Math.min(1, a))})`, spot = (x, y) => [fit.x + x * fit.k, fit.y + y * fit.k]
  async function compose(at1) {
    const mine = ++asked; let next; try { next = await draw(canvas.width, canvas.height, view) } catch { return } if (mine !== asked) return
    was = at1 || !still || still.width !== next.width || still.height !== next.height || calm ? null : still; still = next; fade = was ? 0 : 1; if (calm || !frame) paint(performance.now(), true)
  }
  function size() { const b = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); if (!b.width || !b.height) return; w = b.width; h = b.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); fit = cover(w, h, V.at); if (told) compose(true); paint(performance.now(), true) }
  const glow = (x, y, r, c, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, rgb(c, a)); s.addColorStop(.4, rgb(c, a * .28)); s.addColorStop(1, rgb(c, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2) }

  // The rim of the dish lights up. Listening draws rings in, an answer sends them out, and while it thinks a light runs around.
  function ring(now, [power, seek, say]) {
    const [cx, cy, rx, ry] = V.ring, [x, y] = spot(cx, cy), r = rx * fit.k, flat = ry / rx, arc = (k, from = 0, to = TAU) => { g.beginPath(); g.ellipse(x, y, r * k, r * k * flat, 0, from, to); g.stroke() }, c = state === 'error' ? '255 110 70' : V.ink; if (power < .02) return
    const beat = power * (.8 + shown * .6); glow(x, y, r * (1.5 + shown * .8), c, .3 * beat)
    for (const [wide, a] of [[9, .16], [4, .35], [1.6, .95]]) { g.strokeStyle = rgb(c, a * beat); g.lineWidth = wide * (1 + shown); arc(1) }
    if (seek > .05) for (let i = 0; i < 26; i++) { const a = turn * 2.6 - i * .05; g.strokeStyle = rgb('255 255 255', seek * (1 - i / 26)); g.lineWidth = 4 * (1 - i / 30); arc(1, a - .055, a) }
    for (let i = 0; i < 4; i++) { const t = calm ? i / 4 : (now / 1900 + i / 4) % 1, inward = state === 'listening', k = inward ? .96 - t * .8 : .2 + t * .76, a = (inward ? .5 + shown : say * .8 + shown * .6) * Math.sin(Math.PI * t) * power; if (state !== 'idle' && a > .02) { g.strokeStyle = rgb(c, a * .8); g.lineWidth = 1.5 + shown * 2; arc(k) } }
  }
  // The blade burns brighter with a voice, and two searchlights look around while it thinks or listens.
  function blade(now, [power, seek, say]) {
    const [bx, top, foot] = V.blade, [x, y0] = spot(bx, top), [, y1] = spot(bx, foot), c = state === 'error' ? '255 150 40' : V.ink; if (power < .02) return
    const beat = power * (.55 + shown * 1.2 + say * .1), wide = (18 + 70 * shown) * fit.k * (1 + power), half = (y1 - y0) / 2; g.save(); g.translate(x, y0 + half); g.scale(wide / half, 1); glow(0, 0, half * 1.25, c, Math.min(1, .9 * beat)); g.restore(); g.fillStyle = rgb(c, Math.min(1, power * 2.4)); g.fillRect(x - Math.max(.8, 2.6 * fit.k), y0, Math.max(1.6, 5.2 * fit.k), y1 - y0); glow(x, y0, 60 * fit.k * (1 + shown), c, .5 * beat)
    const run = calm ? .5 : now / 1400 % 1; if (power > .4) glow(x, y1 + (y0 - y1) * run, 60 * fit.k * (1 + shown), '255 225 215', .8 * power * Math.sin(Math.PI * run))
    const beams = Math.max(seek, .35 * +(view.night && state === 'idle')); if (beams > .03) for (const [px, py, way] of V.lights) { const [sx, sy] = spot(px, py), a = -Math.PI / 2 + way * (.28 + .42 * Math.sin((calm ? 0 : now / (seek > .3 ? 1500 : 4200)) + px)), L = 620 * fit.k, b = g.createRadialGradient(sx, sy, 0, sx, sy, L); b.addColorStop(0, rgb('235 240 255', .34 * beams)); b.addColorStop(1, rgb('235 240 255', 0)); g.fillStyle = b; g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy, L, a - .045, a + .045); g.fill() }
  }
  function paint(now, at1) {
    if (!w) return
    const dt = Math.min(.1, (now - last) / 1000 || 0), ease = at1 ? 1 : 1 - Math.exp(-dt * 4), t = calm ? 0 : now / 1000; last = now; mood = mood.map((v, i) => v + (MOOD[state][i] - v) * ease)
    const voice = state === 'speaking' ? .25 + .35 * Math.abs(Math.sin(now / 170) * Math.sin(now / 410)) : state === 'listening' ? level : 0; shown += (voice - shown) * (at1 ? 1 : 1 - Math.exp(-dt * 14)); turn += dt
    const { night, icon } = view; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
    if (!still || still.width !== canvas.width || still.height !== canvas.height) { g.fillStyle = night ? '#0a0f1a' : side === 'bastion' ? '#8799ab' : '#5d6b58'; g.fillRect(0, 0, w, h); if (!still) return } else { if (was) { g.drawImage(was, 0, 0, w, h); fade = Math.min(1, fade + dt / 1.4); g.globalAlpha = fade } g.drawImage(still, 0, 0, w, h); g.globalAlpha = 1; if (fade === 1) was = null }
    // Ships far off keep to their lanes.
    for (const s of ships) { const [[ax, ay], [bx, by], [cx, cy]] = s.lane, q = (s.at + t * s.pace) % 1, p = 1 - q, [x, y] = spot(p * p * ax + 2 * p * q * bx + q * q * cx, p * p * ay + 2 * p * q * by + q * q * cy + s.off), r = Math.max(.6, 1.7 * s.size * Math.max(.55, fit.k)), a = Math.min(1, Math.sin(Math.PI * q) * 5); if (night) { g.globalCompositeOperation = 'lighter'; glow(x, y, r * 4.5, s.ink, .75 * a) } else { g.globalCompositeOperation = 'source-over'; g.fillStyle = rgb(side === 'bastion' ? '28 30 34' : '92 78 74', .75 * a); g.beginPath(); g.ellipse(x, y, r * 2.1, r * .7, 0, 0, TAU); g.fill() } }
    g.globalCompositeOperation = 'lighter'; (V.ring ? ring : blade)(now, mood)
    if (/rain|lightning/.test(icon)) { g.strokeStyle = rgb('200 215 240', .3); g.lineWidth = 1; g.beginPath(); for (const [x, y, s] of drops) { const py = (y + t * s * 1.5) % 1 * h; g.moveTo(x * w, py); g.lineTo(x * w - 3 * s, py + 20 * s) } g.stroke() }
    if (/lightning/.test(icon) && !calm && Math.sin(t * .7) > .985) { g.fillStyle = rgb('200 215 255', .18 + .14 * Math.sin(t * 60)); g.fillRect(0, 0, w, h) }
    g.globalCompositeOperation = 'source-over'
    if (/snow/.test(icon)) for (const [x, y, s] of drops) { g.fillStyle = rgb('255 255 255', .5 + .35 * s / 1.3); g.beginPath(); g.arc(x * w + Math.sin(t * s + y * 9) * 12, (y + t * s * .08) % 1 * h, 1.5 * s * s + .3, 0, TAU); g.fill() }
    if (icon === 'cloud-fog') for (let i = 0; i < 4; i++) { const [, y] = spot(0, 420 + i * 140), high = 130 * fit.k + 20, drift = Math.sin(t * .09 + i * 2) * 18, mist = g.createLinearGradient(0, y - high + drift, 0, y + high + drift), c = night ? '110 112 130' : '220 220 222'; mist.addColorStop(0, rgb(c, 0)); mist.addColorStop(.5, rgb(c, .42)); mist.addColorStop(1, rgb(c, 0)); g.fillStyle = mist; g.fillRect(0, y - high + drift, w, high * 2) }
    g.globalAlpha = 1
  }
  // A phone draws the quiet view less often, which spares its battery.
  const loop = now => { frame = requestAnimationFrame(loop); if (now - last > (fade < 1 ? 20 : state === 'idle' || state === 'off' ? innerWidth < 700 ? 60 : 40 : 20)) paint(now) }
  const go = () => { cancelAnimationFrame(frame); frame = 0; if (!document.hidden && seen && !calm) { last = performance.now(); frame = requestAnimationFrame(loop) } else if (seen) { was = null; fade = 1; paint(performance.now(), true) } }
  // Nobody has said what it is like outside, as before signing in: then the clock decides. It waits a moment, so that a phone loads one picture and not two.
  setTimeout(() => { if (!told) { told = true; if (w) compose(true) } }, 500)
  new ResizeObserver(size).observe(canvas); document.addEventListener('visibilitychange', go); size(); go()
  return {
    set(next) { if (MOOD[next] && next !== state) { state = next; if (calm) paint(performance.now(), true) } }, level(v) { level = v; if (calm && seen) paint(performance.now(), true) }, calm(yes) { calm = yes; go() }, show(yes) { seen = yes; go() },
    home(now) { const next = { share: now.share, night: now.night, icon: now.icon }; tell(next); if (told && JSON.stringify(next) === JSON.stringify(view)) return; told = true; view = next; if (w) compose() },
  }
}

// The line under the name. The Rebels' is two fine waves that cross, the Empire's a row of bars. Nearly flat when nothing is said.
export function drawWaveFor(side, canvas) {
  const g = canvas.getContext('2d'); let want = 0, tall = 0, state = 'idle', calm = false, timer
  const paint = () => {
    const b = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!b.width) return
    if (canvas.width !== Math.round(b.width * dpr)) { canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr) }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, b.width, b.height); const t = calm ? 0 : performance.now() / 1000, to = state === 'listening' ? .12 + want : state === 'speaking' ? .5 + .3 * Math.sin(t * 6) : state === 'thinking' ? .3 : .08, bad = state === 'error'; tall += (Math.min(1, to) - tall) * .25
    if (side === 'bastion') {
      const n = 41, gap = b.width / n; for (let i = 0; i < n; i++) { const mid = Math.sin((i + .5) / n * Math.PI) ** 1.6, v = .1 + mid * tall * (.45 + .55 * Math.abs(Math.sin(i * 1.7 + t * 7) * Math.sin(i * .6 - t * 4))), high = Math.max(3, v * b.height); g.fillStyle = bad ? '#ffb45c' : i % 10 === 0 ? '#e9ecee' : `rgb(255 74 58 / ${.35 + .65 * mid})`; g.fillRect(i * gap + gap * .25, (b.height - high) / 2, gap * .5, high) }
      return
    }
    for (const [ink, shift, width] of [['227 181 92', 0, 2], ['120 190 255', Math.PI, 1.5]]) { const s = g.createLinearGradient(0, 0, b.width, 0), c = bad ? '255 150 110' : ink; s.addColorStop(0, `rgb(${c} / 0)`); s.addColorStop(.5, `rgb(${c} / .95)`); s.addColorStop(1, `rgb(${c} / 0)`); g.strokeStyle = s; g.lineWidth = width; g.beginPath(); for (let x = 0; x <= b.width; x += 3) { const k = x / b.width; g.lineTo(x, b.height / 2 + Math.sin(k * Math.PI) ** 2 * (tall + .06) * b.height * .46 * Math.sin(k * 20 + t * 3 + shift)) } g.stroke() }
  }
  const go = () => { clearInterval(timer); if (calm) for (let i = 0; i < 14; i++) paint(); else timer = setInterval(() => { if (!document.hidden && canvas.isConnected) paint() }, 40) }; go()
  return { set(s) { state = s; if (calm) go() }, level(v) { want = v }, calm(yes) { calm = yes; go() } }
}

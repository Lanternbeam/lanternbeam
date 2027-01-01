// The castle in the middle of the dashboard. It shows real things: as large a share of its windows is lit as of the lights at home, it is day or night as outside, and its weather is the weather report's.
// The candles and the wand light show what the assistant is doing. It has the same handles as core.js: set, level, calm and show, and `home` for the lights and the sky.
import { LAKE, SIZE, cover, scene, tell } from '/wizard/scene.js'
const TAU = Math.PI * 2
// Wand light, candle light, sparks.
const MOOD = { idle: [0, 1, 0], listening: [.75, 1.25, .15], thinking: [.3, 1, 1], speaking: [.55, 1.35, .35], error: [0, .35, 0], off: [0, .12, 0] }
// The same made-up numbers every time, so the candles don't jump.
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
// What part of the picture stays in sight, and the top of the tallest tower.
const AT = [.52, .46], TOP = [1017, 160]

export function drawCore(canvas) {
  const g = canvas.getContext('2d'), roll = dice(11), stars = Array.from({ length: 46 }, () => [roll(), roll() * .2, .5 + roll() * .8, roll() * TAU]), sparks = Array.from({ length: 70 }, () => ({ a: roll() * TAU, r: .6 + roll() * .5, up: roll(), pace: .5 + roll(), size: .8 + roll() * 1.8 })), drops = Array.from({ length: 130 }, () => [roll(), roll(), .5 + roll() * .8])
  const candles = [[.05, .34, 1], [.12, .13, .8], [.19, .3, .62], [.27, .1, .66], [.36, .2, .5], [.8, .2, .62], [.88, .36, .8], [.95, .2, 1]].map(([x, y, s]) => ({ x, y, s, at: roll() * TAU }))
  const draw = scene('castle', AT), wax = new Image(); wax.src = '/wizard/art/candle.webp'
  let w = 0, h = 0, u = 1, dpr = 1, state = 'off', level = 0, shown = 0, mood = [...MOOD.off], calm = false, seen = true, frame = 0, last = 0, turn = 0, view = { share: 0, night: new Date().getHours() < 7 || new Date().getHours() > 18, icon: '' }, fit = { k: 1, x: 0, y: 0 }
  // The picture as it is, the one before it, and how far the change is.
  let still = null, was = null, fade = 1, asked = 0, told = false
  const rgb = (c, a = 1) => `rgb(${c} / ${a})`, spot = (x, y) => [fit.x + x * fit.k, fit.y + y * fit.k]
  async function compose(at1) {
    const mine = ++asked; let next; try { next = await draw(canvas.width, canvas.height, view) } catch { return } if (mine !== asked) return
    was = at1 || !still || still.width !== next.width || still.height !== next.height || calm ? null : still; still = next; fade = was ? 0 : 1; if (calm || !frame) paint(performance.now(), true)
  }
  function size() { const b = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); if (!b.width || !b.height) return; w = b.width; h = b.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); fit = cover(w, h, AT); u = Math.min(w / 900, h / 560); if (told) compose(true); paint(performance.now(), true) }

  function star(x, y, r, a) { g.save(); g.translate(x, y); g.globalAlpha = a; g.fillStyle = '#fff6d6'; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, k = i % 2 ? r * .18 : r; g.lineTo(Math.cos(q) * k, Math.sin(q) * k) } g.fill(); g.restore() }
  function paint(now, at1) {
    if (!w) return
    const dt = Math.min(.1, (now - last) / 1000 || 0), ease = at1 ? 1 : 1 - Math.exp(-dt * 4), t = calm ? 0 : now / 1000; last = now; mood = mood.map((v, i) => v + (MOOD[state][i] - v) * ease)
    const voice = state === 'speaking' ? .3 + .35 * Math.abs(Math.sin(now / 170) * Math.sin(now / 410)) : level; shown += (voice - shown) * (at1 ? 1 : 1 - Math.exp(-dt * 14)); turn += dt * (.4 + mood[2] * 1.6)
    const [wand, wick, dust] = mood, { night, icon } = view; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
    if (!still || still.width !== canvas.width || still.height !== canvas.height) { g.fillStyle = night ? '#0a1226' : '#6f8fb8'; g.fillRect(0, 0, w, h); if (!still) return } else {
      if (was) { g.drawImage(was, 0, 0, w, h); fade = Math.min(1, fade + dt / 1.4); g.globalAlpha = fade } g.drawImage(still, 0, 0, w, h); g.globalAlpha = 1
      // The lake moves: it is drawn again in strips, each a little to the side, more so nearby.
      const shore = spot(0, LAKE)[1] + 2; if (!calm && shore < h) for (let y = shore, n = 0; y < h; n++) { const deep = (y - shore) / (h - shore), high = 1.5 + deep * 2.5, dx = (Math.sin(n * .41 + t * 1.5) + Math.sin(n * .23 - t * 1.1)) * (.4 + deep * 1.9), part = Math.min(high, h - y); if (was) { g.globalAlpha = 1; g.drawImage(was, 0, y * dpr, canvas.width, part * dpr, dx, y, w, part); g.globalAlpha = fade } g.drawImage(still, 0, y * dpr, canvas.width, part * dpr, dx, y, w, part); y += high } g.globalAlpha = 1
      if (fade === 1) was = null
    }
    g.globalCompositeOperation = 'lighter'
    if (night && !/rain|snow|fog|^cloud$|lightning/.test(icon)) for (const [x, y, r, p] of stars) { g.globalAlpha = .7 * Math.sin(t * .9 + p) ** 4; g.fillStyle = '#fff'; g.beginPath(); g.arc(x * w, y * h, r * .8, 0, TAU); g.fill() } g.globalAlpha = 1
    // Weather that moves.
    if (/rain|lightning/.test(icon)) { g.strokeStyle = rgb('200 215 240', .3); g.lineWidth = 1; g.beginPath(); for (const [x, y, s] of drops) { const py = (y + t * s * 1.5) % 1 * h; g.moveTo(x * w, py); g.lineTo(x * w - 3 * s, py + 20 * s) } g.stroke() }
    if (/lightning/.test(icon) && !calm && Math.sin(t * .7) > .985) { g.fillStyle = rgb('200 215 255', .18 + .14 * Math.sin(t * 60)); g.fillRect(0, 0, w, h) }
    if (/snow/.test(icon)) { g.globalCompositeOperation = 'source-over'; for (const [x, y, s] of drops) { g.fillStyle = rgb('255 255 255', .5 + .35 * s / 1.3); g.beginPath(); g.arc(x * w + Math.sin(t * s + y * 9) * 12, (y + t * s * .08) % 1 * h, 1.5 * s * s + .3, 0, TAU); g.fill() } g.globalCompositeOperation = 'lighter' }
    if (icon === 'cloud-fog') { g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const [, y] = spot(0, 300 + i * 150), high = 90 * u + 30, drift = Math.sin(t * .09 + i * 2) * 20, mist = g.createLinearGradient(0, y - high + drift, 0, y + high + drift), c = night ? '120 130 152' : '214 219 228'; mist.addColorStop(0, rgb(c, 0)); mist.addColorStop(.5, rgb(c, .42)); mist.addColorStop(1, rgb(c, 0)); g.fillStyle = mist; g.fillRect(0, y - high + drift, w, high * 2) } g.globalCompositeOperation = 'lighter' }
    // Candles in the air. They burn low when Home Assistant can't be reached.
    for (const k of candles) {
      const s = k.s * Math.max(.62, u * 1.1), tall = 66 * s, wide = tall * 93 / 260, x = k.x * w, y = k.y * h + (calm ? 0 : Math.sin(t * .8 + k.at) * 6 * u), flick = wick * (1 + shown * .9 + (calm ? 0 : .07 * Math.sin(t * 11 + k.at * 5) + .05 * Math.sin(t * 17 + k.at))), cut = .265
      g.globalCompositeOperation = 'source-over'; if (wax.naturalWidth) { const W = wax.naturalWidth, H = wax.naturalHeight, flame = tall * cut * Math.min(1.7, .45 + flick * .55); g.drawImage(wax, 0, H * cut, W, H * (1 - cut), x - wide / 2, y, wide, tall * (1 - cut)); g.globalAlpha = Math.min(1, flick * 1.1); g.drawImage(wax, 0, 0, W, H * cut, x - wide / 2, y - flame, wide, flame + .5); g.globalAlpha = 1 }
      g.globalCompositeOperation = 'lighter'; const fy = y - tall * .13, halo = g.createRadialGradient(x, fy, 0, x, fy, 54 * s * (.6 + flick * .5)); halo.addColorStop(0, rgb(state === 'error' ? '255 110 60' : '255 190 90', (night ? .46 : .16) * Math.min(1.3, flick))); halo.addColorStop(1, rgb('255 160 60', 0)); g.fillStyle = halo; g.fillRect(x - 100 * s, fy - 100 * s, 200 * s, 200 * s)
    }
    // The light at the tip of a wand, above the tallest tower.
    const [lx, top] = spot(...TOP), ly = Math.max(24, top - 16 * u) + (calm ? 0 : Math.sin(t * 1.4) * 4)
    if (wand > .02) { const r = (70 + 170 * shown) * u * (.5 + wand), light = g.createRadialGradient(lx, ly, 0, lx, ly, r * 1.5); light.addColorStop(0, rgb('255 252 235', .9 * wand)); light.addColorStop(.1, rgb('220 232 255', .5 * wand)); light.addColorStop(.35, rgb('190 212 255', .16 * wand)); light.addColorStop(1, rgb('160 190 255', 0)); g.fillStyle = light; g.fillRect(0, 0, w, h); star(lx, ly, r * .42, wand * .7) }
    const ground = spot(0, 640)[1]
    if (dust > .02) for (const p of sparks) { const a = p.a + turn * p.pace, rise = (p.up + turn * .06 * p.pace) % 1, r = (400 - rise * 290) * p.r * u, x = w / 2 + Math.cos(a) * r, y = ground - rise * ground * .9 + Math.sin(a) * r * .16, one = dust * Math.sin(rise * Math.PI) * (Math.sin(a) > -.2 ? 1 : .3); star(x, y, p.size * 3.2 * Math.max(.8, u), one); g.fillStyle = rgb('255 205 100', one * .25); g.beginPath(); g.arc(x, y, p.size * 5 * u, 0, TAU); g.fill() }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  // A phone draws the quiet castle less often, which spares its battery.
  const loop = now => { frame = requestAnimationFrame(loop); if (now - last > (fade < 1 ? 20 : state === 'idle' || state === 'off' ? innerWidth < 700 ? 60 : 40 : 20)) paint(now) }
  const go = () => { cancelAnimationFrame(frame); frame = 0; if (!document.hidden && seen && !calm) { last = performance.now(); frame = requestAnimationFrame(loop) } else if (seen) { was = null; fade = 1; paint(performance.now(), true) } }
  // Nobody has said what it is like outside, as before signing in: then the clock decides. It waits a moment, so that a phone loads one picture and not two.
  setTimeout(() => { if (!told) { told = true; if (w) compose(true) } }, 500)
  wax.decode().then(() => { if (calm && seen) paint(performance.now(), true) }, () => {})
  new ResizeObserver(size).observe(canvas); document.addEventListener('visibilitychange', go); size(); go()
  return {
    set(next) { if (MOOD[next] && next !== state) { state = next; if (calm) paint(performance.now(), true) } }, level(v) { level = v; if (calm && seen) paint(performance.now(), true) }, calm(yes) { calm = yes; go() }, show(yes) { seen = yes; go() },
    home(now) { const next = { share: now.share, night: now.night, icon: now.icon }; tell(next); if (told && JSON.stringify(next) === JSON.stringify(view)) return; told = true; view = next; if (w) compose() },
  }
}

// The line under the name: a thread of wand light. Nearly flat when nothing is said.
export function drawWave(canvas) {
  const g = canvas.getContext('2d'); let want = 0, tall = 0, state = 'idle', calm = false, timer
  const paint = () => {
    const b = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!b.width) return
    if (canvas.width !== Math.round(b.width * dpr)) { canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr) }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, b.width, b.height); const t = calm ? 0 : performance.now() / 1000, to = state === 'listening' ? .12 + want : state === 'speaking' ? .5 + .3 * Math.sin(t * 6) : state === 'thinking' ? .3 : .1; tall += (Math.min(1, to) - tall) * .25
    const y = x => { const k = x / b.width, mid = Math.sin(k * Math.PI) ** 2; return b.height / 2 + mid * tall * b.height * .46 * (Math.sin(k * 21 + t * 5) * .6 + Math.sin(k * 37 - t * 7) * .4) }
    for (const [width, a] of [[5, .16], [1.6, .95]]) { const ink = g.createLinearGradient(0, 0, b.width, 0), c = state === 'error' ? '255 130 90' : '255 214 128'; ink.addColorStop(0, `rgb(${c} / 0)`); ink.addColorStop(.5, `rgb(${c} / ${a})`); ink.addColorStop(1, `rgb(${c} / 0)`); g.strokeStyle = ink; g.lineWidth = width; g.beginPath(); for (let x = 0; x <= b.width; x += 3) g.lineTo(x, y(x)); g.stroke() }
    for (let i = 1; i < 8; i++) { const x = b.width * i / 8, r = (2.4 + 2 * Math.sin(t * 2.2 + i * 1.9)) * Math.sin(i / 8 * Math.PI) + 1; g.fillStyle = '#fff2c8'; g.beginPath(); for (let n = 0; n < 8; n++) { const q = n * Math.PI / 4, k = n % 2 ? r * .25 : r; g.lineTo(x + Math.cos(q) * k, y(x) + Math.sin(q) * k) } g.fill() }
  }
  const go = () => { clearInterval(timer); if (calm) for (let i = 0; i < 14; i++) paint(); else timer = setInterval(() => { if (!document.hidden && canvas.isConnected) paint() }, 40) }; go()
  return { set(s) { state = s; if (calm) go() }, level(v) { want = v }, calm(yes) { calm = yes; go() } }
}

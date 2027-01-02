// The lighthouse in the middle of the dashboard. It shows real things: as large a share of its windows is lit as of the lights at home, it is day or night as outside, and its weather is the weather report's.
// The beam shows what the assistant is doing. It has the same handles as core.js: set, level, calm and show, and `home` for the lights and the sky.
import { beams } from '/lantern/beam.js'
import { SIZE, cover, scene, tell } from '/wizard/scene.js'
const TAU = Math.PI * 2, AT = [.5, .2]
// Where the lamp is in each picture, in its own pixels of SIZE.
const LAMP = { night: [765, 188], day: [769, 152] }
// How bright the beam is, and how fast it goes around.
const MOOD = { idle: [.5, .28], listening: [.95, .12], thinking: [.85, 2.1], speaking: [.9, .5], error: [.5, 0], off: [0, 0] }
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647

export function drawCore(canvas) {
  const g = canvas.getContext('2d'), roll = dice(7), draw = scene('light', AT, { folder: '/lantern/art/', apart: true }), drops = Array.from({ length: 130 }, () => [roll(), roll(), .5 + roll() * .8])
  const hour = new Date().getHours(); let w = 0, h = 0, dpr = 1, state = 'off', level = 0, shown = 0, power = 0, pace = 0, angle = .5, calm = false, seen = true, frame = 0, last = 0, view = { share: 0, night: hour < 7 || hour > 18, icon: '' }, fit = { k: 1, x: 0, y: 0 }
  // The picture as it is, the one before it, and how far the change is.
  let still = null, was = null, fade = 1, asked = 0, told = false, lit = view.night
  const rgb = (c, a) => `rgb(${c} / ${Math.max(0, Math.min(1, a))})`
  async function compose(at1) {
    const mine = ++asked, { night } = view; let next; try { next = await draw(canvas.width, canvas.height, view) } catch { return } if (mine !== asked) return
    was = at1 || !still || still.width !== next.width || still.height !== next.height || calm ? null : still; still = next; lit = night; fade = was ? 0 : 1; if (calm || !frame) paint(performance.now(), true)
  }
  function size() { const b = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); if (!b.width || !b.height) return; w = b.width; h = b.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); fit = cover(w, h, AT); if (told) compose(true); paint(performance.now(), true) }
  const glow = (x, y, r, c, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, rgb(c, a)); s.addColorStop(.25, rgb(c, a * .35)); s.addColorStop(1, rgb(c, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2) }
  function light(x, y) {
    const c = state === 'error' ? '255 120 80' : '255 226 168', day = lit ? 1 : state === 'idle' ? .28 : .55, strong = power * day * (.75 + shown * .6), reach = Math.hypot(w, h) * .95
    if (strong < .01) return
    for (const b of beams(angle)) {
      const far = reach * b.long, a = strong * b.light; if (far < 4 || a < .01) continue
      const s = g.createLinearGradient(x, y, x + b.way * far, y); s.addColorStop(0, rgb(c, .17 * a)); s.addColorStop(.35, rgb(c, .075 * a)); s.addColorStop(1, rgb(c, 0)); g.fillStyle = s
      for (let wide = .012; wide < .13; wide += .012) { g.beginPath(); g.moveTo(x, y - 5 * fit.k); g.lineTo(x + b.way * far, y - far * wide); g.lineTo(x + b.way * far, y + far * wide); g.lineTo(x, y + 5 * fit.k); g.fill() }
    }
    const flash = Math.max(...beams(angle).map(b => b.flash)); glow(x, y, (70 + 130 * flash + 90 * shown) * Math.max(.5, fit.k), c, strong * (.45 + .5 * flash))
  }
  function paint(now, at1) {
    if (!w) return
    const dt = Math.min(.1, (now - last) / 1000 || 0), ease = at1 ? 1 : 1 - Math.exp(-dt * 4), t = calm ? 0 : now / 1000, mood = MOOD[state]; last = now; power += (mood[0] - power) * ease; pace += (mood[1] - pace) * ease; if (!calm) angle = (angle + dt * pace) % TAU
    const voice = state === 'speaking' ? .3 + .5 * Math.abs(Math.sin(now / 170) * Math.sin(now / 410)) : state === 'listening' ? level : 0; shown += (voice - shown) * (at1 ? 1 : 1 - Math.exp(-dt * 14))
    const { night, icon } = view; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
    if (!still || still.width !== canvas.width || still.height !== canvas.height) { g.fillStyle = night ? '#0c2a55' : '#8fbbe2'; g.fillRect(0, 0, w, h); if (!still) return } else { if (was) { g.drawImage(was, 0, 0, w, h); fade = Math.min(1, fade + dt / 1.4); g.globalAlpha = fade } g.drawImage(still, 0, 0, w, h); g.globalAlpha = 1; if (fade === 1) was = null }
    const [lx, ly] = LAMP[lit ? 'night' : 'day']; g.globalCompositeOperation = 'lighter'; light(fit.x + lx * fit.k, fit.y + ly * fit.k)
    if (/rain|lightning/.test(icon)) { g.strokeStyle = rgb('200 215 240', .3); g.lineWidth = 1; g.beginPath(); for (const [x, y, s] of drops) { const py = (y + t * s * 1.5) % 1 * h; g.moveTo(x * w, py); g.lineTo(x * w - 3 * s, py + 20 * s) } g.stroke() }
    if (/lightning/.test(icon) && !calm && Math.sin(t * .7) > .985) { g.fillStyle = rgb('200 215 255', .18); g.fillRect(0, 0, w, h) }
    g.globalCompositeOperation = 'source-over'
    if (/snow/.test(icon)) for (const [x, y, s] of drops) { g.fillStyle = rgb('255 255 255', .5 + .35 * s / 1.3); g.beginPath(); g.arc(x * w + Math.sin(t * s + y * 9) * 12, (y + t * s * .08) % 1 * h, 1.5 * s * s + .3, 0, TAU); g.fill() }
    if (icon === 'cloud-fog') for (let i = 0; i < 4; i++) { const y = fit.y + (420 + i * 140) * fit.k + Math.sin(t * .09 + i * 2) * 18, high = 130 * fit.k + 20, c = night ? '110 122 145' : '222 226 230', mist = g.createLinearGradient(0, y - high, 0, y + high); mist.addColorStop(0, rgb(c, 0)); mist.addColorStop(.5, rgb(c, .42)); mist.addColorStop(1, rgb(c, 0)); g.fillStyle = mist; g.fillRect(0, y - high, w, high * 2) }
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

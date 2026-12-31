// The core in the middle: a figure of light inside a globe. It shows what the assistant is really doing, and moves with the sound of the microphone.
const TAU = Math.PI * 2
const LOOK = { idle: [.16, .28, 192], listening: [.42, .75, 188], thinking: [1.5, .55, 205], speaking: [.5, .8, 186], error: [.1, .35, 36], off: [.05, .12, 205] }

// Points spread evenly over a globe, joined to their nearest neighbors.
function globe(n) {
  const p = Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r] }), links = new Set()
  p.forEach((a, i) => p.map((b, j) => [(a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, j]).sort((x, y) => x[0] - y[0]).slice(1, 4).forEach(([, j]) => links.add(Math.min(i, j) * 1000 + Math.max(i, j))))
  return { p, links: [...links].map(k => [Math.floor(k / 1000), k % 1000]) }
}
const half = [[0, -.64], [.2, -.64, .315, -.51, .31, -.31], [.312, -.27, .315, -.25, .318, -.235], [.36, -.27, .375, -.2, .355, -.12], [.34, -.06, .315, -.045, .298, -.06], [.285, .05, .2, .15, .1, .2], [.06, .215, .03, .22, 0, .22]]
const chest = [[.15, .16], [.16, .24, .155, .31, .2, .36], [.32, .43, .52, .46, .63, .55], [.71, .61, .74, .72, .76, .86], [.5, 1, .2, 1.02, 0, 1.02]]
// The right half, and then the same mirrored and walked back.
function figure([start, ...curves]) {
  const path = new Path2D(), ends = [start, ...curves.map(c => c.slice(4))]
  path.moveTo(...start); for (const c of curves) path.bezierCurveTo(...c)
  for (let i = curves.length - 1; i >= 0; i--) { const c = curves[i], to = ends[i]; path.bezierCurveTo(-c[2], c[3], -c[0], c[1], -to[0], to[1]) }
  return path
}

export function drawCore(canvas) {
  const g = canvas.getContext('2d'), { p, links } = globe(120), head = figure(half), body = figure(chest), test = document.createElement('canvas').getContext('2d')
  // A net of points inside the figure.
  const net = []
  for (let i = 0; i < 1500 && net.length < 110; i++) { const a = i * .754877 % 1 * 1.6 - .8, b = i * .569840 % 1 * 1.6 - .66; if ((test.isPointInPath(head, a, b) || test.isPointInPath(body, a, b)) && net.every(q => (q[0] - a) ** 2 + (q[1] - b) ** 2 > .0042)) net.push([a, b]) }
  const mesh = net.flatMap((a, i) => net.map((b, j) => [(a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, j]).filter(x => x[1] > i && x[0] < .022).map(x => [i, x[1]]))
  let w = 0, h = 0, R = 0, cx = 0, cy = 0, state = 'idle', level = 0, shown = 0, spin = 0, speed = .16, glow = .28, hue = 192, calm = false, frame = 0, last = 0, seen = true
  const ink = (a, l = 62, s = 100) => `hsl(${hue} ${s}% ${l}% / ${a})`

  function size() {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
    if (!box.width || !box.height) return
    w = box.width; h = box.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0)
    R = Math.min(w * .30, h * .405); cx = w / 2; cy = h * .47; paint(performance.now(), true)
  }
  const ring = (r, from, to, width, a, dash) => { g.beginPath(); g.arc(cx, cy, r, from, to); g.lineWidth = width; g.strokeStyle = ink(a); g.setLineDash(dash || []); g.stroke() }
  const dot = (x, y, r, a) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = ink(a, 82); g.fill() }

  function paint(now, still) {
    const dt = Math.min(.1, (now - last) / 1000 || 0), [toSpeed, toGlow, toHue] = LOOK[state], ease = still ? 1 : 1 - Math.exp(-dt * 4); last = now
    speed += (toSpeed - speed) * ease; glow += (toGlow - glow) * ease; hue += (toHue - hue) * ease
    const talk = state === 'speaking' ? .32 + .3 * Math.abs(Math.sin(now / 170) * Math.sin(now / 410)) : level
    shown += (talk - shown) * (still ? 1 : 1 - Math.exp(-dt * 14)); spin += speed * dt
    const beat = 1 + shown * .05 + (calm ? 0 : Math.sin(now / 1700) * .006), r = R * beat, power = glow + shown * .5
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'
    // Light on the floor and around the globe.
    const halo = g.createRadialGradient(cx, cy, r * .5, cx, cy, r * 1.75); halo.addColorStop(0, ink(.1 + power * .22, 50)); halo.addColorStop(.42, ink(.08 + power * .17, 48)); halo.addColorStop(1, ink(0, 40)); g.fillStyle = halo; g.fillRect(0, 0, w, h)
    const floor = cy + R * 1.12
    for (const [k, a] of [[1.05, .5], [.78, .3], [.5, .7], [.26, .9]]) { g.beginPath(); g.ellipse(cx, floor, R * k, R * k * .13, 0, 0, TAU); g.lineWidth = k > 1 ? 1.6 : 1; g.strokeStyle = ink(a * (.55 + power * .5)); g.setLineDash(k === .78 ? [2, 5] : []); g.stroke() }
    g.setLineDash([])
    g.save(); g.translate(cx, floor); g.scale(1, .13); const pool = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.05); pool.addColorStop(0, ink(.75, 70)); pool.addColorStop(.35, ink(.28, 55)); pool.addColorStop(1, ink(0)); g.fillStyle = pool; g.beginPath(); g.arc(0, 0, R * 1.05, 0, TAU); g.fill(); g.restore()
    // Rings that turn at their own pace.
    ring(R * 1.16, 0, TAU, 1, .22, [1, 6]); ring(R * 1.24, 0, TAU, 1, .14)
    for (const [k, at, long, width, a, pace] of [[1.24, 2.75, .62, 7, .55, .5], [1.24, -.42, .72, 7, .5, .5], [1.24, 4.9, .5, 3, .8, .5], [1.38, .2, 1.2, 1.5, .55, -.35], [1.38, 3.3, .9, 1.5, .55, -.35], [1.52, 1.1, 2.1, 1, .3, .2], [1.52, 4.2, 1.7, 1, .3, .2]]) ring(R * k, at + spin * pace, at + long + spin * pace, width, a * (.6 + power * .5))
    for (let i = 0; i < 9; i++) { const a = i * .71 + (i % 2) * .3 - spin * .35, k = i % 2 ? 1.38 : 1.52; dot(cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k, i % 3 ? 1.6 : 2.6, .8) }
    // Two orbits, tilted.
    for (const [tilt, pace] of [[-.06, 1], [.05, -.7]]) { g.beginPath(); g.ellipse(cx, cy + R * .03, R * 1.55, R * .28, tilt, 0, TAU); g.lineWidth = 1; g.strokeStyle = ink(.3); g.stroke(); for (let i = 0; i < 2; i++) { const a = spin * pace + i * Math.PI + tilt * 9, x = Math.cos(a) * R * 1.55, y = Math.sin(a) * R * .28; dot(cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + R * .03 + x * Math.sin(tilt) + y * Math.cos(tilt), 2.6, .9) } }
    // The globe.
    const ball = g.createRadialGradient(cx - r * .2, cy - r * .3, r * .1, cx, cy, r); ball.addColorStop(0, ink(.05, 40)); ball.addColorStop(.72, ink(.1 + power * .08, 40)); ball.addColorStop(.93, ink(.32 + power * .2, 50)); ball.addColorStop(1, ink(.75, 66)); g.fillStyle = ball; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill()
    const c = Math.cos(spin), s = Math.sin(spin), at = p.map(([x, y, z]) => [cx + (x * c + z * s) * r * .985, cy + y * r * .985, z * c - x * s])
    g.lineWidth = .8
    for (const front of [0, 1]) { g.beginPath(); for (const [i, j] of links) if ((at[i][2] + at[j][2] > 0) === !!front) { g.moveTo(at[i][0], at[i][1]); g.lineTo(at[j][0], at[j][1]) } g.strokeStyle = ink(front ? .34 + power * .2 : .13); g.stroke() }
    for (const q of at) if (q[2] > -.2) dot(q[0], q[1], 1 + q[2], .35 + q[2] * .5)
    // The figure, inside.
    g.save(); g.beginPath(); g.arc(cx, cy, r * .985, 0, TAU); g.clip(); g.translate(cx, cy + r * .03); g.scale(r * .97, r * .97)
    for (const shape of [body, head]) {
      const fill = g.createLinearGradient(0, -.6, 0, .95); fill.addColorStop(0, ink(.24 + power * .16, 52)); fill.addColorStop(1, ink(.12, 45)); g.fillStyle = fill; g.fill(shape)
      for (const [width, a] of [[.05, .1], [.022, .26], [.008, .95]]) { g.lineWidth = width; g.strokeStyle = ink(a * (.75 + power * .35), width < .01 ? 76 : 58); g.stroke(shape) }
    }
    g.beginPath(); for (const [i, j] of mesh) { g.moveTo(...net[i]); g.lineTo(...net[j]) } g.lineWidth = .0035; g.strokeStyle = ink(.3 + power * .25, 66); g.stroke()
    net.forEach((q, i) => { const a = .45 + .5 * Math.sin(now / (state === 'thinking' ? 140 : 900) + i * 1.7); if (a > .1) { g.beginPath(); g.arc(q[0], q[1], .0085, 0, TAU); g.fillStyle = ink(a, 84); g.fill() } })
    g.restore()
    // The bright edge.
    for (const [width, a] of [[9, .1], [4.5, .24], [1.8, .95]]) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.lineWidth = width; g.strokeStyle = ink(a * (.75 + power * .4), width < 2 ? 78 : 58); g.stroke() }
    for (const [from, long] of [[3.5, 1], [.1, .9], [1.2, .75]]) { g.beginPath(); g.arc(cx, cy, r * .985, from + Math.sin(spin * .6) * .25, from + long + Math.sin(spin * .6) * .25); g.lineWidth = 5; g.lineCap = 'round'; g.strokeStyle = ink(.35 + power * .4, 84); g.stroke(); g.lineCap = 'butt' }
    g.globalCompositeOperation = 'source-over'
  }
  // 30 pictures a second are plenty at rest, and spare a tablet's battery.
  const loop = now => { frame = requestAnimationFrame(loop); if (now - last > (state === 'idle' ? 32 : 15)) paint(now) }
  const go = () => { cancelAnimationFrame(frame); if (!document.hidden && seen && !calm) { last = performance.now(); frame = requestAnimationFrame(loop) } else if (seen) paint(performance.now(), true) }
  const watch = new ResizeObserver(size); watch.observe(canvas); document.addEventListener('visibilitychange', go)
  size(); go()
  return {
    set(next) { if (LOOK[next] && next !== state) { state = next; if (calm) paint(performance.now(), true) } },
    level(v) { level = v; if (calm && seen) paint(performance.now(), true) },
    calm(yes) { calm = yes; go() }, show(yes) { seen = yes; go() },
  }
}

// The line under the name. Flat when nothing is said.
export function drawWave(canvas) {
  const g = canvas.getContext('2d'), N = 61, bars = new Float32Array(N); let want = 0, state = 'idle', calm = false, timer
  const paint = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!box.width) return
    if (canvas.width !== Math.round(box.width * dpr)) { canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr) }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, box.width, box.height)
    const step = box.width / N, now = performance.now()
    for (let i = 0; i < N; i++) {
      const mid = 1 - Math.abs(i - (N - 1) / 2) / ((N - 1) / 2), shape = Math.abs(Math.sin(i * 1.9) * .6 + Math.sin(i * .73 + 1) * .4), loud = state === 'listening' ? want : state === 'speaking' ? .45 + .3 * Math.sin(now / 160) : 0
      const to = mid ** 1.3 * (state === 'thinking' ? .12 + .12 * Math.sin(now / 130 - i * .45) : (calm ? .3 : .22 + .05 * Math.sin(now / 900 + i)) * shape + loud * shape * (calm ? 1 : .7 + .5 * Math.sin(now / 70 + i * 2.3)))
      bars[i] += (Math.min(1, Math.max(0, to)) - bars[i]) * .35
      const tall = Math.max(1.5, bars[i] * box.height); g.fillStyle = state === 'error' ? `rgb(255 196 107 / ${.25 + mid * .7})` : `hsl(190 100% ${58 + mid * 12}% / ${.2 + mid * .75})`; g.fillRect(i * step + step / 2 - 1.2, (box.height - tall) / 2, 2.4, tall)
    }
  }
  const go = () => { clearInterval(timer); if (calm) { for (let i = 0; i < 12; i++) paint() } else timer = setInterval(() => { if (!document.hidden && canvas.isConnected) paint() }, 33) }
  go()
  return { set(s) { state = s; if (calm) go() }, level(v) { want = v }, calm(yes) { calm = yes; go() } }
}

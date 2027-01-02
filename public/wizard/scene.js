// The two photographs, the castle and the house in its grounds, and the light in their windows.
// Each has a day and a night picture, the glow of all its windows alone on black, and a map that gives every window a number from 1 to 255.
// A window is lit when its number is at most the share of lights that are on, so each window lights and goes out by itself.
const FOLDER = '/wizard/art/'
// How large the pictures are measured, and where the castle's lake begins.
export const SIZE = [1536, 1024], LAKE = 775
// From which number on windows stay dark. One light at home lights at least one window.
export const upTo = share => share > 0 ? Math.max(2, Math.round(Math.min(1, share) * 255)) : 0
// Keep only the glow of lit windows. `pixels` and `numbers` are RGBA rows of `wide`; from `lake` down the picture is water, which mirrors the windows above it.
export function dim(pixels, numbers, wide, limit, lake = Infinity) {
  const all = new Float32Array(wide), lit = new Float32Array(wide), high = pixels.length / 4 / wide, shore = Math.min(high, lake)
  for (let y = 0, i = 0; y < shore; y++) for (let x = 0; x < wide; x++, i += 4) { const on = numbers[i] && numbers[i] <= limit, light = pixels[i]; all[x] += light; if (on) lit[x] += light; else pixels[i] = pixels[i + 1] = pixels[i + 2] = 0 }
  if (shore === high) return pixels
  // A window's reflection is a little wider than the window.
  const reach = Math.round(wide / 110), part = new Float32Array(wide)
  for (let x = 0; x < wide; x++) { let a = 0, b = 0; for (let k = Math.max(0, x - reach); k <= Math.min(wide - 1, x + reach); k++) { a += all[k]; b += lit[k] } part[x] = a > 1 ? b / a : limit / 255 }
  for (let y = shore, i = shore * wide * 4; y < high; y++) for (let x = 0; x < wide; x++, i += 4) { pixels[i] *= part[x]; pixels[i + 1] *= part[x]; pixels[i + 2] *= part[x] }
  return pixels
}
// How a picture of SIZE fills w × h without bending. `at` is the point of it that stays in sight.
export function cover(w, h, at = [.5, .5]) { const k = Math.max(w / SIZE[0], h / SIZE[1]); return { k, x: (w - SIZE[0] * k) * at[0], y: (h - SIZE[1] * k) * at[1] } }

const files = {}
const loadFrom = src => files[src] ||= (async () => { const i = new Image(); i.src = src; await i.decode(); return i })().catch(e => { delete files[src]; throw e })
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const dull = icon => /rain|snow|fog|lightning|^cloud$|wind/.test(icon)

// Draws a scene in the size and state asked for, on a canvas of its own. Small screens get the small pictures. Galaxy and Lanternbeam have their own pictures in another folder. `apart` says that the day and night pictures don't match window for window, so each has a glow and a map of its own.
export function scene(name, at, { folder = FOLDER, lake = name === 'castle' ? LAKE : Infinity, apart = false } = {}) {
  const load = file => loadFrom(folder + file)
  let glow = null, made = ''
  async function windows(size, limit, name) {
    const key = `${name} ${size} ${limit}`; if (made === key) return glow
    const [light, numbers] = await Promise.all([load(`${name}-glow${size}.webp`), load(`${name}-rank${size}.webp`)]), w = light.naturalWidth, h = light.naturalHeight, c = sheetOf(w, h), g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(numbers, 0, 0); const n = g.getImageData(0, 0, w, h).data; g.drawImage(light, 0, 0); const p = g.getImageData(0, 0, w, h); dim(p.data, n, w, limit, Number.isFinite(lake) ? Math.round(lake * h / SIZE[1]) : Infinity); g.putImageData(p, 0, 0); made = key; return glow = c
  }
  return async function draw(w, h, { share, night, icon }) {
    const size = Math.max(w, h * 1.5) > 1000 ? '' : '-s', limit = upTo(share), [base, light] = await Promise.all([load(`${name}-${night ? 'night' : 'day'}${size}.webp`), limit ? windows(size, limit, apart ? `${name}-${night ? 'night' : 'day'}` : name) : null])
    const c = sheetOf(w, h), g = c.getContext('2d'), { k, x, y } = cover(w, h, at), whole = [x, y, SIZE[0] * k, SIZE[1] * k]; g.imageSmoothingQuality = 'high'; g.drawImage(base, ...whole)
    // Under clouds the picture loses its sun.
    if (dull(icon)) { g.globalCompositeOperation = 'saturation'; g.fillStyle = `rgb(128 128 128 / ${night ? .35 : .6})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = night ? '#a3acc0' : '#98a2b3'; g.fillRect(0, 0, w, h) }
    if (light) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = night ? 1 : dull(icon) || apart ? .85 : .6; g.drawImage(light, ...whole) }
    return c
  }
}

// What the house shows is the same as what the castle shows.
let now = null; const watching = new Set()
export function tell(state) { now = state; for (const f of [...watching]) f(state) }
// The house in the castle grounds, as a picture for the dashboard.
export function grounds(alt, draw = scene('grounds', [.46, .5])) {
  const canvas = document.createElement('canvas'); canvas.className = 'art house'; if (alt) { canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', alt) } else canvas.setAttribute('aria-hidden', 'true')
  let turn = 0, old = null, frame = 0, been = false
  async function paint() {
    const b = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * dpr), h = Math.round(b.height * dpr), mine = ++turn; if (!w || !h || !now) return
    let next; try { next = await draw(w, h, now) } catch { return } if (mine !== turn) return
    cancelAnimationFrame(frame); const g = canvas.getContext('2d'), before = old && old.width === w && old.height === h ? old : null, from = performance.now(); old = next
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const step = t => { const a = before ? Math.min(1, (t - from) / 1200) : 1; if (before) { g.globalAlpha = 1; g.drawImage(before, 0, 0) } g.globalAlpha = a; g.drawImage(next, 0, 0); if (a < 1) frame = requestAnimationFrame(step) }; step(from)
  }
  let last = ''; const heard = () => { if (been && !canvas.isConnected) return watching.delete(heard); const key = JSON.stringify(now); if (key !== last) { last = key; paint() } }
  watching.add(heard); new ResizeObserver(() => { been ||= canvas.isConnected; paint() }).observe(canvas); return canvas
}

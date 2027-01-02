// A printer's picture, in every look. Pictures of the same machine lie over each other: one with its lights off, one for each way they can be on, and the print head, which moves while it prints.
import { printerPicture, printerScene } from './model.js'
import { MOTION } from './printers/motion.js'

// Which picture goes with the lights.
export const pictureFor = ({ chamber, bed }, hasBed) => bed && hasBed ? { blue: ['bed', 'both'], red: ['hot', 'hotboth'] }[bed][+chamber] : chamber ? 'on' : 'off'
// What the picture shows, in words.
export const pictureWords = (model, s, hasBed) => `${model}, chamber light ${s.chamber ? 'on' : 'off'}${hasBed ? `, heatbed light ${s.bed ? `on and ${s.bed}` : 'off'}` : ''}${s.moving ? ', printing' : ''}`
// How far the head goes to each side, for the style sheet. The filament tube of an open printer stays fixed at one end and stretches along with the head.
export function motionStyle(at) {
  const [w, h] = at.size, out = {}, pct = n => `${+(n * 100).toFixed(2)}%`
  for (const side of ['left', 'right']) {
    const [x, y] = at[side], k = side[0]
    out[`--${k}x`] = pct(x); out[`--${k}y`] = pct(y)
    if (at.tube) { const long = (at.tube[2] - at.tube[0]) * w, scale = (long - x * w) / long; out[`--${k}s`] = scale.toFixed(4); out[`--${k}a`] = `${(Math.atan(-y * h / (scale * long)) * 180 / Math.PI).toFixed(3)}deg` }
  }
  if (at.tube) out['--held'] = `${pct(at.tube[2])} ${pct(at.tube[3])}`
  return out
}

// Gives the picture and what to call when something changed, or null for a model without one. calm: says that nothing should move.
export function printerPic(printer, calm = () => false) {
  const name = printerPicture(printer.model), at = name && MOTION[name]; if (!at) return null
  const div = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d }
  const img = (file, cls = '') => { const i = document.createElement('img'); i.src = `/printers/${name}-${file}.webp`; i.alt = ''; [i.width, i.height] = at.size; i.decoding = 'async'; i.className = cls; return i }
  const pair = part => [img(`${part}-off`), img(`${part}-on`, 'lit')], reach = div('reach', div('head', ...pair('head'))), box = div('machine-pic', img('off'), ...at.tube ? [div('tube', ...pair('tube'))] : [], reach), lit = {}
  for (const [k, v] of Object.entries(motionStyle(at))) box.style.setProperty(k, v)
  if (!at.tube) reach.style.maskImage = reach.style.webkitMaskImage = `url("/printers/${name}-mask.webp")`  // The head goes behind the frame.
  box.setAttribute('role', 'img')
  let now = null
  const paint = states => {
    const s = printerScene(printer, states), want = pictureFor(s, at.bed)
    box.classList.toggle('on', s.chamber); box.classList.toggle('moving', s.moving && !calm()); const words = pictureWords(printer.model, s, at.bed); if (box.getAttribute('aria-label') !== words) box.setAttribute('aria-label', words)
    if (want === now) return; now = want
    const show = () => { if (now === want) for (const k in lit) lit[k].classList.toggle('shown', k === want) }
    // Fetched when it is first needed, and faded in once it is there.
    if (want !== 'off' && !lit[want]) { lit[want] = img(want, 'light'); box.firstChild.after(lit[want]); lit[want].decode().catch(() => {}).then(() => requestAnimationFrame(() => requestAnimationFrame(show))) } else show()
  }
  return { box, paint }
}

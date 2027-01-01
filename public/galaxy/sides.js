// Choosing between the Rebels and the Empire, and the jump past the stars from one to the other.
// ui.js waits for the skin, so this file can't use its el.
function el(tag, props = {}, ...inner) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inner.flat()); return e }
const less = matchMedia('(prefers-reduced-motion: reduce)')

// Both sides fill the screen, each in its own colors and lettering. Leaving it without a choice keeps the side that is shown.
export function chooseSide(sides, now) {
  return new Promise(done => {
    const box = el('dialog', { className: 'sides', 'aria-label': 'Choose your side' }, el('h1', { textContent: 'Choose your side', tabIndex: -1, autofocus: true }), el('div', { className: 'pair-of-sides' }, Object.entries(sides).map(([id, s]) => el('button', { type: 'button', className: `side-${id}`, onclick: () => box.close(id) }, el('img', { src: `/galaxy/${id}.svg`, alt: '', width: 72, height: 72 }), el('b', { textContent: s.name }), el('span', { textContent: s.motto })))), el('p', { textContent: 'You can change sides any time in Settings.' }))
    box.onclose = () => { box.remove(); done(box.returnValue || now) }; document.body.append(box); box.showModal()
  })
}

// Stars stretch into lines, then the page opens again as the other side.
export function jump(to, calm) {
  const go = () => location.reload(); if (calm || less.matches) return go()
  const canvas = el('canvas', { className: 'starjump', 'aria-hidden': 'true' }), g = canvas.getContext('2d'), w = canvas.width = innerWidth, h = canvas.height = innerHeight, far = Math.hypot(w, h) / 2, LONG = 1100, from = performance.now()
  const stars = Array.from({ length: 420 }, () => ({ a: Math.random() * Math.PI * 2, r: .04 + Math.random(), s: .5 + Math.random() })), ink = to === 'bastion' ? ['255 214 208', '255 74 58'] : ['235 244 255', '110 176 255']
  document.body.append(canvas); setTimeout(go, LONG + 60)
  const step = now => {
    const t = Math.min(1, (now - from) / LONG), fast = t ** 3; g.globalAlpha = 1; g.fillStyle = `rgb(3 5 10 / ${Math.min(1, .25 + t * 2)})`; g.fillRect(0, 0, w, h); g.lineCap = 'round'
    for (const s of stars) { const a = s.r * far * (1 + fast * 2.2), b = a + 1.5 + fast * far * .9 * s.s, c = Math.cos(s.a), d = Math.sin(s.a); g.strokeStyle = `rgb(${ink[s.s > 1.1 ? 1 : 0]} / ${Math.min(1, t * 4)})`; g.lineWidth = s.s * (1 + fast * 2); g.beginPath(); g.moveTo(w / 2 + c * a, h / 2 + d * a); g.lineTo(w / 2 + c * b, h / 2 + d * b); g.stroke() }
    // It ends in the color of the other side's wall, so that the new page doesn't flash.
    if (t > .8) { g.fillStyle = `rgb(${to === 'bastion' ? '11 12 14' : '29 40 56'} / ${(t - .8) * 5})`; g.fillRect(0, 0, w, h) }
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

// Small helpers to draw with. Nothing here knows about the home.
import { ICONS } from '/command/icons.js'
import { skin } from '/command/skin.js'
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v)
    else if (k in node && k !== 'list') node[k] = v
    else if (v != null) node.setAttribute(k, v)
  }
  node.append(...kids.flat(Infinity).filter(k => k != null && k !== false))
  return node
}
export const say = (node, value) => { if (node.textContent !== String(value)) node.textContent = value }
const NS = 'http://www.w3.org/2000/svg'
export function svg(tag, props = {}, ...kids) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n }
export const icon = name => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, ...ICONS[name].map(([t, a]) => svg(t, a)))
export const art = (name, alt = '') => skin.art?.(name, alt) || el('img', { src: `/command/art/${name}.webp`, alt, className: `art ${name}`, draggable: false })

// A line over time with a filled area. Pointing at it says the time and the value.
export function areaChart({ label, show, empty }) {
  const W = 600, H = 220, box = el('div', { className: 'chart' }), plot = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': label }), top = el('span', { className: 'peak' }), from = el('span', { className: 'from' }), to = el('span', { className: 'to' }), tip = el('span', { className: 'tip', hidden: true }), mark = el('i', { className: 'mark', hidden: true }), none = el('p', { className: 'none', textContent: empty })
  for (let i = 1; i < 6; i++) plot.append(svg('line', { x1: i * W / 6, x2: i * W / 6, y1: 0, y2: H, class: 'grid' })); for (let i = 1; i < 4; i++) plot.append(svg('line', { x1: 0, x2: W, y1: i * H / 4, y2: i * H / 4, class: 'grid' }))
  const area = svg('path', { class: 'area' }), line = svg('path', { class: 'line', 'vector-effect': 'non-scaling-stroke' }); plot.append(area, line)
  box.append(plot, top, from, to, mark, tip, none)
  let points = [], a = 0, b = 1, max = 1, low = 0
  const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), y = v => H - (v - low) / (max - low) * (H - 26)
  const move = e => {
    if (points.length < 2) return
    const r = plot.getBoundingClientRect(), t = a + (e.clientX - r.left) / r.width * (b - a), p = points.reduce((x, q) => Math.abs(q.t - t) < Math.abs(x.t - t) ? q : x), left = (p.t - a) / (b - a)
    tip.hidden = mark.hidden = false; say(tip, `${clock(p.t)}, ${show(p.v)}`); mark.style.left = tip.style.left = left * 100 + '%'; mark.style.top = y(p.v) / H * 100 + '%'; tip.classList.toggle('right', left > .6)
  }
  plot.addEventListener('pointermove', move); plot.addEventListener('pointerdown', move); plot.addEventListener('pointerleave', () => { tip.hidden = mark.hidden = true })
  return { node: box, draw(list, start, end, base = 0) {
    points = list; none.hidden = list.length > 1; for (const n of [area, line]) n.setAttribute('d', ''); say(top, ''); say(from, ''); say(to, '')
    if (list.length < 2) return
    a = start ?? list[0].t; b = end ?? list.at(-1).t; low = base; max = Math.max(...list.map(p => p.v)) || 1
    const d = list.map((p, i) => `${i ? 'L' : 'M'}${((p.t - a) / (b - a) * W).toFixed(1)} ${y(p.v).toFixed(1)}`).join(''), x = t => ((t - a) / (b - a) * W).toFixed(1)
    line.setAttribute('d', d); area.setAttribute('d', `${d}L${x(list.at(-1).t)} ${H}L${x(list[0].t)} ${H}Z`); say(top, `Peak ${show(max)}`); say(from, clock(a)); say(to, clock(b))
  } }
}
export function barList(rows, show) { const max = Math.max(...rows.map(r => r.v ?? 0), 0) || 1; return el('ul', { className: 'bars' }, rows.map(r => { const fill = el('i'); fill.style.width = `${Math.max(0, (r.v ?? 0) / max * 100)}%`; return el('li', {}, el('span', { textContent: r.name }), el('b', {}, fill), el('em', { textContent: r.v === null ? 'No reading' : show(r.v) })) })) }

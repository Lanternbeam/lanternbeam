// Draws one series as a line over time or as bars, with a readout that follows the pointer or the arrow keys.
const NS = 'http://www.w3.org/2000/svg'
const make = (tag, props = {}, words) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); if (words != null) n.textContent = words; return n }

export function niceTop(max) {
  if (!(max > 0)) return { top: 1, step: 0.5 }
  const rough = max / 4, size = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].map(n => n * size).find(s => s >= rough)
  return { top: Math.ceil(max / step - 1e-9) * step, step }
}

export function drawChart(box, { kind, points, from, to, unit, show, when, tick, label, width, pick, full }) {
  const height = width < 520 ? 240 : 320, left = 44, right = 12, top = 24, bottom = 30, w = width - left - right, h = height - top - bottom
  const known = points.filter(p => p.v !== null), { top: max, step } = full ? { top: full, step: full / 4 } : niceTop(Math.max(0, ...known.map(p => p.v))), y = v => top + h - v / max * h
  const svg = make('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'group', tabindex: '0', 'aria-label': `${label}. Use the left and right arrow keys to read each value.${pick ? ' Press Enter to look inside one.' : ''}`, class: pick ? 'pick' : '' })
  svg.append(make('text', { x: 0, y: 12, class: 'axis' }, unit))
  for (let v = 0; v <= max + step / 2; v += step) svg.append(make('line', { x1: left, x2: width - right, y1: y(v), y2: y(v), class: 'grid' }), make('text', { x: left - 8, y: y(v) + 4, class: 'axis', 'text-anchor': 'end' }, Number(v.toFixed(3)).toLocaleString()))
  const slot = w / Math.max(1, points.length), x = kind === 'bars' ? (_, i) => left + slot * (i + 0.5) : p => left + (p.t - from) / (to - from) * w
  const mark = make('g', { class: 'mark', visibility: 'hidden' }), tip = Object.assign(document.createElement('div'), { className: 'tip', hidden: true }), big = document.createElement('strong'), small = document.createElement('span')
  tip.append(big, small)
  let bars = []
  if (kind === 'bars') {
    const thick = Math.min(24, slot * 0.6), skip = Math.ceil(46 / slot)
    bars = points.map((p, i) => {
      if ((points.length - 1 - i) % skip === 0) svg.append(make('text', { x: x(p, i), y: height - 8, class: 'axis', 'text-anchor': 'middle' }, tick(p.t)))
      if (!p.v) return null
      const tall = Math.max(2, p.v / max * h), r = Math.min(4, tall), l = x(p, i) - thick / 2, bar = make('path', { class: p.chosen ? 'bar chosen' : 'bar', d: `M${l} ${top + h}v${r - tall}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}v${tall - r}z` })
      // `part` is the lower share of the bar, drawn over it with a thin gap.
      const low = p.part > 0 ? p.part / max * h : 0
      svg.append(bar); if (low) svg.append(make('path', { class: 'gap', d: `M${l} ${top + h - low - 2}h${thick}v2h${-thick}z` }), make('path', { class: 'part', d: `M${l} ${top + h}v${-low}h${thick}v${low}z` }))
      return bar
    })
  } else {
    // Labels sit on round clock times: the smallest step that leaves room for each.
    const need = (to - from) * 76 / w, every = [10, 15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 7200].map(m => m * 6e4).find(m => m >= need) || 6048e5, zone = new Date(from).getTimezoneOffset() * 6e4
    for (let t = Math.ceil((from - zone) / every) * every + zone; t <= to; t += every) { const px = x({ t }); if (px >= left + 24 && px <= width - 28) svg.append(make('text', { x: px, y: height - 8, class: 'axis', 'text-anchor': 'middle' }, tick(t))) }
    if (points.length > 1) {
      const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')
      svg.append(make('path', { class: 'wash', d: `${path}L${x(points.at(-1)).toFixed(1)} ${top + h}L${x(points[0]).toFixed(1)} ${top + h}Z` }), make('path', { class: 'line', d: path }))
    }
    if (points.length) svg.append(make('circle', { class: 'dot', r: 5, cx: x(points.at(-1)), cy: y(points.at(-1).v) }))
    mark.append(make('line', { y1: top, y2: top + h, class: 'cross' }), make('circle', { class: 'dot', r: 5 })); svg.append(mark)
  }
  let at = -1
  const show1 = i => {
    if (i < 0 || i >= points.length) return
    at = i
    const p = points[i], px = x(p, i)
    big.textContent = p.v === null ? 'Not recorded' : show(p.v); small.textContent = [p.says, p.name || when(p.t)].filter(Boolean).join('. '); tip.hidden = false
    tip.style.left = `${Math.min(Math.max(px - tip.offsetWidth / 2, 0), width - tip.offsetWidth)}px`; tip.style.top = `${Math.max(0, y(p.v || 0) - tip.offsetHeight - 14)}px`
    bars.forEach((b, k) => b?.classList.toggle('on', k === i))
    if (kind === 'line') { mark.setAttribute('visibility', 'visible'); mark.firstChild.setAttribute('x1', px); mark.firstChild.setAttribute('x2', px); mark.lastChild.setAttribute('cx', px); mark.lastChild.setAttribute('cy', y(p.v)) }
  }
  const hide = () => { at = -1; tip.hidden = true; mark.setAttribute('visibility', 'hidden'); bars.forEach(b => b?.classList.remove('on')) }
  const move = e => { const px = e.clientX - svg.getBoundingClientRect().left; let best = -1, gap = Infinity; points.forEach((p, i) => { const d = Math.abs(x(p, i) - px); if (d < gap) { gap = d; best = i } }); show1(best) }
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide() }); svg.addEventListener('blur', hide)
  svg.addEventListener('keydown', e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); show1(at < 0 ? points.length - 1 : Math.min(points.length - 1, Math.max(0, at + by))) } else if (e.key === 'Escape') hide(); else if (e.key === 'Enter' && pick && points[at]?.v != null) pick(points[at]) })
  // A tap is read from the pointer itself. Safari on a phone can hold back the click when a tap also shows the readout.
  let down = null
  if (pick) {
    svg.addEventListener('pointerdown', e => { down = e.button ? null : [e.clientX, e.clientY] }); svg.addEventListener('pointercancel', () => { down = null })
    svg.addEventListener('pointerup', e => { const tap = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10; down = null; if (tap) { move(e); if (points[at]?.v != null) pick(points[at]) } })
  }
  tip.setAttribute('role', 'status')
  box.replaceChildren(svg, tip)
}

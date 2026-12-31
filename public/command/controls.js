// Rows, switches and small parts that more than one page uses. What a device offers is worked out in the shared model.js.
import { live } from '/command/live.js'
import { el, say } from '/command/ui.js'
import * as m from '/model.js'
import { asReadings, onlyActs } from '/people.js'

export const day = (t, more) => new Date(t).toLocaleDateString([], more)
export const kwNow = v => v == null ? 'No reading' : Math.abs(v) < 1 ? `${Math.round(v * 1000).toLocaleString()} W` : `${v.toFixed(2)} kW`
export const kwh = v => v == null ? 'No reading' : v >= 1000 ? `${(v / 1000).toFixed(1)} MWh` : `${v.toFixed(v < 100 ? 1 : 0)} kWh`
export const watt = w => `${w < 10 ? w.toFixed(1) : Math.round(w).toLocaleString()} W`
export const listed = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
export const soft = (words = '') => el('p', { className: 'soft', textContent: words })
export const card = (title, ...kids) => el('section', { className: 'panel card' }, el('h2', {}, el('span', { textContent: title })), ...kids)
// One button per choice, like tabs, for a floor or a time range.
export const picks = (label, list, now, pick) => el('div', { className: 'seg', role: 'group', 'aria-label': label }, list.map(([id, name]) => el('button', { type: 'button', textContent: name, 'aria-pressed': String(id === now), onclick: () => pick(id) })))
export const fact = label => { const value = el('dd'), node = el('div', {}, el('dt', { textContent: label }), value); return { node, set(v) { node.hidden = v == null; if (v != null) say(value, v) } } }

export function toggle(name, press) {
  const b = el('button', { type: 'button', className: 'switch', role: 'switch', 'aria-label': name, onclick: press }, el('i'))
  return { node: b, paint(on, down, waiting) { b.setAttribute('aria-checked', String(on)); b.disabled = down || live.viewOnly; b.classList.toggle('waiting', !!waiting) } }
}

// Builds the controls for one device again only when what it offers changes, so a slider is never replaced while it is held.
export function controlSet(id, offered = m.controlsFor) {
  const controls = s => live.viewOnly ? asReadings(offered(s)) : offered(s), box = el('div', { className: 'acts' })
  let made = '', parts = []
  const build = list => {
    parts = []
    const nodes = list.map((c, i) => {
      const now = () => controls(live.states[id])[i] || c, name = m.nameOf(live.states[id])
      if (c.kind === 'said') { const out = el('strong', { className: 'said-is' }); parts.push(v => say(out, v.text)); return out }
      if (c.kind === 'toggle') { const t = toggle(name, () => live.control(id, now(), now().on ? c.offService : c.onService)); parts.push(v => t.paint(v.on, false, live.states[id]?.waiting)); return t.node }
      if (c.kind === 'button') { const b = el('button', { type: 'button', className: 'btn', textContent: c.label, 'aria-label': `${c.label} ${name}`, onclick: () => live.control(id, now(), c.service) }); parts.push(v => { b.disabled = !!v.off }); return b }
      if (c.kind === 'range') {
        const out = el('output'), input = el('input', { type: 'range', min: c.min, max: c.max, step: c.step, 'aria-label': `${c.label}, ${name}` }); let held = false
        input.addEventListener('input', () => { held = true; say(out, input.value + c.unit) })
        input.addEventListener('change', () => { held = false; live.control(id, c, c.service, { [c.field]: Number(input.value) * (c.scale || 1) }) })
        parts.push(v => { if (!held) { input.value = v.value; say(out, v.value + c.unit) } })
        return el('label', { className: 'range' }, el('span', { textContent: c.label }), input, out)
      }
      if (c.kind === 'step') {
        const out = el('output'); let wanted = null, timer
        const move = by => { const v = now(), next = Number(Math.min(v.max, Math.max(v.min, (wanted ?? v.value) + by * v.step)).toFixed(4)); wanted = next; say(out, next + c.unit); clearTimeout(timer); timer = setTimeout(() => { wanted = null; live.control(id, c, c.service, { [c.field]: next }) }, 700) }
        parts.push(v => { if (wanted === null) say(out, v.value + c.unit) })
        return el('div', { className: 'step', role: 'group', 'aria-label': name }, el('button', { type: 'button', className: 'btn', textContent: '−', 'aria-label': `Lower ${name}`, onclick: () => move(-1) }), out, el('button', { type: 'button', className: 'btn', textContent: '+', 'aria-label': `Raise ${name}`, onclick: () => move(1) }))
      }
      if (c.kind === 'colors') {
        const dots = c.options.map(o => { const dot = el('i'); dot.style.background = o.css; return el('button', { type: 'button', 'aria-label': `${o.name}, ${name}`, title: o.name, onclick: () => live.control(id, c, c.service, o.data) }, dot) })
        parts.push(v => dots.forEach((b, n) => b.setAttribute('aria-pressed', String(n === v.value)))); return el('div', { className: 'colors', role: 'group', 'aria-label': `Color, ${name}` }, dots)
      }
      const s = el('select', { 'aria-label': c.label === name ? name : `${c.label}, ${name}`, onchange: () => live.control(id, c, c.service, { [c.field]: s.value }) }, c.options.map(o => el('option', { value: o, textContent: o.charAt(0).toUpperCase() + o.slice(1).replaceAll('_', ' ') })))
      parts.push(v => { if (document.activeElement !== s) s.value = v.value }); return s
    })
    const wide = nodes.filter((_, i) => ['range', 'colors'].includes(list[i].kind))
    box.classList.toggle('wide', wide.length > 0); box.replaceChildren(...nodes.filter(n => !wide.includes(n)), ...wide)
  }
  return { box, paint() {
    const s = live.states[id], list = m.isDown(s) ? [] : controls(s), key = JSON.stringify(list.map(c => [c.kind, c.label, c.service, c.min, c.max, c.options]))
    if (key !== made) { made = key; build(list) }
    list.forEach((c, i) => parts[i](c))
  } }
}

export function deviceRow(id, within = '', label = '', offered) {
  const name = el('b'), note = el('small'), { box, paint } = controlSet(id, offered), row = el('li', { className: 'row' }, el('span', {}, name, note), box); let seen
  live.onPaint(() => {
    if (seen === live.states[id]) return
    seen = live.states[id]; if (!seen || live.viewOnly && onlyActs(id)) { row.hidden = true; return }
    row.hidden = false; const full = m.nameOf(seen)
    say(name, label || (within && full.startsWith(within + ' ') ? full.slice(within.length + 1) : full)); say(note, seen.waiting ? 'Waiting for the device' : m.isDown(seen) ? 'Not responding' : m.detail(seen)); row.classList.toggle('on', seen.state === 'on'); paint()
  })
  return row
}
export const reading = id => { const v = el('strong'), n = el('li', { className: 'row' }, el('span', {}, el('b', { textContent: m.nameOf(live.states[id]) })), v); live.onPaint(() => { say(v, live.states[id] ? m.describe(live.states[id]) : 'Gone'); v.classList.toggle('faded', m.isDown(live.states[id])) }); return n }
export const extra = (ids, label) => ids.length ? el('details', {}, el('summary', { textContent: `${label} (${ids.length})` }), el('ul', {}, ids.map(reading))) : null

// A still picture that is fetched again every 10 seconds while it can be seen.
export function picture(id, alt, again) {
  const img = el('img', { alt, className: 'shot', hidden: true }); let last = '', at = 0
  img.addEventListener('error', () => { img.hidden = true }); img.addEventListener('load', () => { img.hidden = false })
  live.onPaint(() => {
    const s = live.states[id], path = m.isDown(s) ? null : s.attributes.entity_picture
    if (typeof path !== 'string' || !path.startsWith('/')) { img.hidden = true; last = ''; return }
    if (path === last && !(again && !document.hidden && Date.now() - at > 10000)) return
    last = path; at = Date.now(); img.src = live.auth.data.hassUrl + path + (again ? `${path.includes('?') ? '&' : '?'}at=${at}` : '')
  })
  return img
}

// A bar cut into shares of one whole.
export function shares(parts) {
  const bar = el('div', { className: 'shares', role: 'img' }), key = el('ul', { className: 'key' })
  const blocks = parts.map(p => { const block = el('span', { className: p.tone }), value = el('strong'), item = el('li', {}, el('i', { className: p.tone }), value, el('span', { textContent: p.name })); bar.append(block); key.append(item); return { block, value, item } })
  return { node: el('div', {}, bar, key), paint: (values, show) => { blocks.forEach((b, i) => { const v = values[i]; b.block.hidden = b.item.hidden = !(v > 0); b.block.style.flexGrow = String(v || 0); say(b.value, show(v)) }); bar.setAttribute('aria-label', parts.map((p, i) => values[i] > 0 ? `${p.name} ${show(values[i])}` : '').filter(Boolean).join(', ')) } }
}

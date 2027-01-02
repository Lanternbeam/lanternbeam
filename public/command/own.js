// Draws the widgets people added themselves. What they may hold is worked out in the shared ownwidgets.js.
import { live } from '/command/live.js'
import { areaChart, el, say } from '/command/ui.js'
import { cameraView } from '/command/cams.js'
import { deviceRow } from '/command/controls.js'
import * as m from '/model.js'
import { daysUntil, filled, share } from '/ownwidgets.js'

const now = id => live.states[id] ? m.describe(live.states[id]) : 'Not in Home Assistant'
const line = (name, value) => el('li', { className: 'row' }, el('span', {}, name), value)
const nameOf = p => p.name || (live.states[p.id] ? m.nameOf(live.states[p.id]) : p.id)
const reading = (node, id) => { live.onPaint(() => { say(node, now(id)); node.classList.toggle('faded', m.isDown(live.states[id])) }); return node }

const SHOW = {
  value: p => line(el('b', { textContent: nameOf(p) }), reading(el('strong'), p.id)),
  big: p => el('li', { className: 'own-big' }, reading(el('strong'), p.id), el('small', { textContent: nameOf(p) })),
  control: p => live.states[p.id] ? deviceRow(p.id, '', p.name) : SHOW.value(p),
  bar(p) { const fill = el('i'); live.onPaint(() => { const at = share(live.states[p.id]?.state, p.min, p.max); fill.style.width = `${(at ?? 0) * 100}%` }); return el('li', { className: 'own-bar' }, el('span', {}, el('b', { textContent: nameOf(p) }), reading(el('strong'), p.id)), el('span', { className: 'track' }, fill)) },
  chart(p) {
    const unit = live.states[p.id]?.attributes.unit_of_measurement || '', chart = areaChart({ label: `${nameOf(p)}, last ${p.hours} hours`, show: v => `${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit ? (unit === '%' || unit.startsWith('°') ? '' : ' ') + unit : ''}`, empty: 'No readings yet.' }); let asked = 0
    live.onPaint(async () => {
      if (Date.now() - asked < 6e5 || !live.online) return
      asked = Date.now(); const start = asked - p.hours * 36e5
      try {
        const got = await live.conn.sendMessagePromise({ type: 'recorder/statistics_during_period', start_time: new Date(start).toISOString(), end_time: new Date(asked).toISOString(), period: '5minute', statistic_ids: [p.id], types: ['mean', 'state'] })
        const list = (got?.[p.id] || []).map(r => ({ t: +new Date(r.start), v: r.mean ?? r.state })).filter(x => Number.isFinite(x.v)), low = Math.min(...list.map(x => x.v)), high = Math.max(...list.map(x => x.v))
        // A temperature that moves between 68 and 72 would be a flat line above zero.
        chart.draw(list, undefined, undefined, low > 0 && low < high / 2 ? 0 : low - ((high - low) || 1) * .2)
      } catch { asked = Date.now() - 5.4e5 }
    })
    return el('li', { className: 'own-chart' }, p.name ? el('small', { textContent: p.name }) : null, chart.node)
  },
  camera: p => live.states[p.id] ? el('li', { className: 'own-camera' }, cameraView(p.id)) : SHOW.value(p),
  // A script can do anything in a home, so it asks first.
  button: p => live.viewOnly ? null : el('li', {}, el('button', { type: 'button', className: 'btn own-button', textContent: nameOf(p), onclick: () => { const d = m.domainOf(p.id); live.send([p.id], d, d === 'scene' || d === 'script' ? 'turn_on' : 'press', {}, d === 'script' ? `Run ${nameOf(p)}?` : undefined) } })),
  text(p) { const node = el('span'); live.onPaint(() => say(node, filled(p.text, now))); return el('li', { className: 'own-text' }, node) },
  days: p => { const is = el('strong'); live.onPaint(() => say(is, daysUntil(p.date))); return line(el('b', { textContent: p.name || new Date(`${p.date}T12:00`).toLocaleDateString([], { month: 'long', day: 'numeric' }) }), is) },
}
export const drawParts = w => el('ul', { className: 'own-parts' }, w.parts.map(p => SHOW[p.show](p)))

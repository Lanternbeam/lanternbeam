// The Solar page, and the energy history that the Bambu page uses too.
import { live } from '/command/live.js'
import { el, say } from '/command/ui.js'
import { card, day, fact, kwh, kwNow, picks, shares, soft } from '/command/controls.js'
import { clock } from '/model.js'
import { drawChart } from '/chart.js'
import * as sun from '/solar.js'
import * as per from '/periods.js'

const looks = new Map(); let recent = '24h'
export const dated = (t, more) => day(t, { month: 'short', day: 'numeric', ...more })
const hour = t => new Date(t).toLocaleTimeString([], { hour: 'numeric' })
const periodName = p => {
  if (p.by === 'hour') return `${dated(p.start, { weekday: 'short' })}, ${hour(p.start)} to ${hour(p.end)}`
  if (p.by === 'day') return day(p.start, { weekday: 'long', month: 'long', day: 'numeric', ...new Date(p.start).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' } })
  return p.by === 'year' ? String(new Date(p.start).getFullYear()) : p.by === 'month' ? day(p.start, { month: 'long', year: 'numeric' }) : p.end - p.start < 90000000 ? dated(p.start) : `${dated(p.start)} to ${dated(p.end - 1)}`
}
export const askAll = async asks => Object.fromEntries(await Promise.all(Object.entries(asks).map(async ([k, q]) => [k, await live.conn.sendMessagePromise(q)])))
// Draws a chart as wide as its place, and again when that changes.
export function plotBox(tone = '') {
  const node = el('div', { className: `plot ${tone}` }); let drawn = null, wide = 0
  const render = () => { if (drawn && node.clientWidth) { wide = node.clientWidth; drawChart(node, { ...drawn, width: wide }) } }, watch = new ResizeObserver(() => { if (!node.isConnected) watch.disconnect(); else if (node.clientWidth !== wide) render() })
  setTimeout(() => watch.observe(node)); return { node, draw(what) { drawn = what; render() } }
}

// Energy for any date: a period to total, a breakdown, and bars that open.
// `from` has: id, load(span, by, now), verb, show, tone, long, changed(period).
export function energyExplorer(from) {
  // What is being looked at outlives a redraw of the page. It starts at today, hour by hour.
  if (!looks.has(from.id)) looks.set(from.id, { date: Date.now(), range: 'day', by: 'hour', today: true })
  let look = looks.get(from.id), turn = 0, at = Date.now(), rows = []
  const chosen = () => per.period(per.shownRange(look), look.date), title = el('h3'), total = el('p', { className: 'big-now' }), about = soft(), plot = plotBox(from.tone), note = soft(), list = el('dl', { className: 'numbers' }), ranges = el('div'), parts = el('div'), numbers = el('details', { ontoggle: () => listAll() }, el('summary', { textContent: 'Show the numbers' }), list)
  const back = el('button', { type: 'button', className: 'btn', textContent: '‹', onclick: () => go(per.step(look, true)) }), next = el('button', { type: 'button', className: 'btn', textContent: '›', onclick: () => go(per.step(look, false)) })
  const date = el('input', { type: 'date', 'aria-label': 'Date', onchange: () => { if (date.value) { const [y, mo, d] = date.value.split('-').map(Number); go({ date: +new Date(y, mo - 1, d), range: 'day', by: 'hour' }) } } })
  const listAll = () => { if (numbers.open) list.replaceChildren(...rows.map(x => el('div', {}, el('dt', { textContent: x.name }), el('dd', { textContent: from.show(x.v) })))) }
  const load = async () => {
    const mine = ++turn, by = look.by, now = new Date(), span = chosen(), widened = span.by !== look.range; plot.node.classList.add('busy')
    try {
      const { bars, first } = await from.load(span, by, now)
      if (mine !== turn || !plot.node.isConnected) return
      const running = span.end > +now, sum = first === null ? null : bars.reduce((s, b) => s + (b.v || 0), 0), fine = bars.length > 100
      say(total, from.show(sum)); say(about, first === null ? '' : `${from.verb} ${running ? span.by === 'day' ? 'so far today' : `so far this ${span.by}` : 'in total'}, shown ${{ hour: 'hourly', day: 'daily', week: 'weekly', month: 'monthly' }[by]}.${by === 'hour' ? '' : ` Select a ${fine ? 'point' : 'bar'} to look inside that ${by}.`}`)
      const points = bars.map(b => ({ t: fine ? (b.start + b.end) / 2 : b.start, v: b.v, name: periodName(b), span: b, chosen: widened && look.date >= b.start && look.date < b.end })), long = span.end - span.start > 864000000
      say(note, first === null ? 'Nothing has been recorded for this time.' : first > bars[0].end && first - span.start > 86400000 ? `Recording started ${dated(first)}, so there is nothing before that.` : '')
      rows = points.filter(x => x.v !== null).reverse(); listAll()
      plot.draw({ kind: fine ? 'line' : 'bars', points: fine ? points.filter(x => x.v !== null && x.span.end <= +now) : points, from: span.start, to: span.end, unit: 'kWh', show: from.show, label: `Energy ${from.verb.toLowerCase()} by ${by}`, pick: by === 'hour' ? null : x => go(per.pickPart(look, x.span)),
        tick: t => by === 'month' ? day(t, { month: 'short' }) : by === 'week' ? dated(t) : by === 'day' ? long ? day(t, { day: 'numeric' }) : day(t, { weekday: 'short' }) : !fine ? hour(t) : long ? dated(t) : `${day(t, { weekday: 'short' })} ${hour(t)}` })
    } catch { if (mine === turn && plot.node.isConnected) say(note, 'The energy history could not be loaded. It will be tried again in a few minutes.') }
    if (mine === turn) plot.node.classList.remove('busy')
  }
  // While today is picked, the date follows the clock past midnight.
  function go(to) { look = { ...to, today: new Date(to.date).toDateString() === new Date().toDateString() }; looks.set(from.id, look); refresh() }
  function refresh() {
    if (look.today) look.date = Date.now()
    const p = chosen(), iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, keep = document.activeElement?.textContent, row = [ranges, parts].find(x => x.contains(document.activeElement))
    ranges.replaceChildren(picks('Period to total', per.RANGES, p.by, id => go(per.setRange(look, id, from.long)))); parts.replaceChildren(picks('Break down', per.PARTS, look.by, by => go(per.setPart(look, by, from.long))))
    if (row) [...row.querySelectorAll('button')].find(b => b.textContent === keep)?.focus()
    date.max = iso(new Date()); date.value = iso(new Date(look.date)); back.setAttribute('aria-label', `Previous ${p.by}`); next.setAttribute('aria-label', `Next ${p.by}`); next.disabled = p.end > Date.now(); say(title, periodName(p))
    load(); from.changed?.(p)
  }
  setTimeout(refresh)
  live.onPaint(() => { if (plot.node.isConnected && live.online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); if (look.today) refresh(); else load() } })
  const field = (name, box) => el('div', { className: 'field' }, el('span', { textContent: name, 'aria-hidden': 'true' }), box)
  return { chosen, node: el('div', { className: 'explorer' }, el('div', { className: 'fields' }, field('Period', ranges), field('Show', parts), field('Date', date)), el('div', { className: 'period' }, back, title, next), total, about, plot.node, note, numbers) }
}

export function solarPage(sheet) {
  const { solar } = live.kit
  if (!solar) return sheet('Solar', '', el('p', { textContent: 'No Enphase solar panels are shown. Add them in Home Assistant, or turn them on in Settings.' }))
  const big = el('p', { className: 'big-now' }), who = soft(), flowTitle = el('h3'), out = shares([{ name: 'used at home', tone: 't-home' }, { name: 'sent to the grid', tone: 't-grid' }]), into = shares([{ name: 'from your panels', tone: 't-sun' }, { name: 'from the grid', tone: 't-grid' }]), flow = el('div', {}, flowTitle, out.node, into.node)
  live.onPaint(() => {
    const n = sun.solarNow(solar, live.states); say(big, kwNow(n.made)); say(who, n.reporting === n.count ? `All ${n.count} inverters added together` : `${n.reporting} of ${n.count} inverters are answering`); flow.hidden = n.home === null
    if (n.home !== null) { const sending = n.net < 0; say(flowTitle, sending ? 'Where your solar power is going' : 'Where your home’s power comes from'); out.node.hidden = !sending; into.node.hidden = sending; out.paint([n.home, -n.net], kwNow); into.paint([n.made, n.net], kwNow) }
  })

  const about = soft(), title = el('h3'), plot = plotBox('t-line'), note = soft(), list = el('dl', { className: 'numbers' }), picker = el('div'); let turn = 0, at = Date.now()
  const load = async () => {
    const mine = ++turn, chosen = sun.RECENT.find(r => r.id === recent) || sun.RECENT[0]; plot.node.classList.add('busy')
    try {
      const now = new Date(), fine = await live.conn.sendMessagePromise(sun.recentRequest(chosen.hours, solar.inverters, now)); if (mine !== turn || !plot.node.isConnected) return
      const points = sun.powerLine(fine, sun.solarNow(solar, live.states).made, now), top = points.reduce((a, b) => b.v > a.v ? b : a, { v: 0, t: +now }), from = now - chosen.hours * 3600000
      say(title, `Power over the last ${chosen.name}`.replace('last 1 hour', 'last hour')); say(about, points.length ? `${kwh(sun.lineEnergy(points))} made.${top.v > 0 ? ` Highest: ${kwNow(top.v)} at ${clock(new Date(top.t))}.` : ''}` : 'No history has been recorded for this time.'); say(note, points.length && points[0].t - from > 900000 ? `Recording started ${clock(new Date(points[0].t))}.` : '')
      list.replaceChildren(...points.filter(p => p.v !== null).map(p => el('div', {}, el('dt', { textContent: clock(new Date(p.t)) }), el('dd', { textContent: kwNow(p.v) }))))
      plot.draw({ kind: 'line', points, from, to: +now, unit: 'kW', show: kwNow, when: t => clock(new Date(t)), tick: t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), label: `Solar power, ${chosen.name}` })
    } catch { if (mine === turn && plot.node.isConnected) say(note, 'The history could not be loaded. It will be tried again in a few minutes.') }
    if (mine === turn) plot.node.classList.remove('busy')
  }
  const pick = () => picker.replaceChildren(picks('Time range', sun.RECENT.map(r => [r.id, r.name]), recent, id => { recent = id; pick(); picker.querySelector('[aria-pressed=true]').focus(); load() }))
  if (!sun.RECENT.some(r => r.id === recent)) recent = sun.RECENT.at(-1).id
  pick(); setTimeout(load); live.onPaint(() => { if (live.online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); load() } })

  const made = energyExplorer({ id: 'solar', verb: 'Made', show: v => v >= 1000 && v < 100000 ? `${Math.round(v).toLocaleString()} kWh` : kwh(v), tone: 't-made', long: true, load: async (span, by, now) => sun.energyBars(by, span, await askAll(sun.energyRequests(span, solar.inverters, now))) })

  // The Envoy's own meters: live figures, then lifetime totals drawn to one scale.
  const f = { made: fact('Solar meter'), used: fact('Home use'), grid: fact('Grid'), today: fact('Made today'), week: fact('Made in 7 days') }, warn = el('p', { className: 'hint' })
  const life = [['lifeMade', 'Made by solar', 't-sun'], ['lifeUsed', 'Used at home', 't-home'], ['lifeOut', 'Sent to the grid', 't-grid'], ['lifeIn', 'Taken from the grid', 't-grid']].map(([key, label, tone]) => { const fill = el('i', { className: tone }), v = el('strong'); return { key, fill, v, row: el('li', {}, el('span', { textContent: label }), v, el('span', { className: 'track' }, fill)) } }), lifeBox = el('div', {}, el('h3', { textContent: 'Since it was installed' }), el('ul', { className: 'life' }, life.map(l => l.row)))
  live.onPaint(() => {
    const n = sun.solarNow(solar, live.states), most = Math.max(...life.map(l => n[l.key] || 0), 0)
    f.made.set(n.reported === null ? null : kwNow(n.reported)); f.used.set(n.used === null ? null : kwNow(n.used)); f.grid.set(n.net === null ? null : n.net < 0 ? `${kwNow(-n.net)} out` : `${kwNow(n.net)} in`); f.today.set(n.today === null ? null : kwh(n.today)); f.week.set(n.week === null ? null : kwh(n.week))
    for (const l of life) { const v = n[l.key]; l.row.hidden = v === null; say(l.v, kwh(v)); l.fill.style.width = `${most ? Math.max(0, v || 0) / most * 100 : 0}%` }
    lifeBox.hidden = !most; warn.hidden = n.low === null; if (n.low !== null) say(warn, `The Envoy’s solar meter is reading ${Math.round(n.low * 100)}% of what the inverters add up to. Its home use figure and lifetime solar total depend on that meter, so they are probably too low. The top of this page uses the inverters instead.`)
  })
  return sheet('Solar', '', el('div', { className: 'solar-top' }, card('Making now', big, who, flow), card('Power', picker, title, about, plot.node, note, el('details', {}, el('summary', { textContent: 'Show the numbers' }), list))),
    card('Energy made', made.node), Object.keys(solar.envoy).length ? card('What the Envoy reports', el('dl', {}, Object.values(f).map(x => x.node)), warn, lifeBox) : null)
}

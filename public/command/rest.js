// The Sleep Number and Temperature pages and the refrigerator's card, carried over from the Home page. Wizard shows them.
import { live } from '/command/live.js'
import { el, say } from '/command/ui.js'
import { card, controlSet, day, deviceRow, picks, shares, soft } from '/command/controls.js'
import { askAll, dated, plotBox } from '/command/energy.js'
import { nightRequests, nightsOf } from '/bed.js'
import { fridgeNow } from '/fridge.js'
import * as m from '/model.js'
import { buildTemps, goalOf, readHumidity, readTemp, showHumidity, showTemp } from '/temperature.js'

const pair = (label, value) => value === null ? null : el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: value }))
const known = id => { const s = live.states[id]; return m.isDown(s) || ['unknown', ''].includes(s.state) ? null : s.state }

export function fridgeCard(flip) {
  const { fridge } = live.kit, title = el('p', { className: 'big-now small' }), note = soft(), facts = el('dl'), box = card('Refrigerator', title, note, facts); box.querySelector('h2').append(flip); let seen = ''
  live.onPaint(() => { const now = fridgeNow(fridge, live.states), key = JSON.stringify(now); if (key === seen) return; seen = key; title.dataset.tone = now.ok ? '' : 'warn'; say(title, now.title); say(note, now.note); facts.replaceChildren(...[...now.temps.map(t => pair(t.label, t.value)), pair('Doors', now.doors), pair('Alerts', now.alerts)].filter(Boolean)) })
  return box
}

function warmth(group, note) {
  const { reg } = live
  return card(group.name, note ? soft(note) : null, el('dl', { className: 'heats' }, group.items.map(item => {
    const value = el('dd'), goal = el('small'), humid = el('small')
    live.onPaint(() => {
      const s = live.states[item.id], wet = readHumidity(live.states[item.damp ? item.id : item.humidity]), now = item.damp ? wet : readTemp(s, reg.unit), to = goalOf(live.states[item.goal], reg.unit)
      say(value, now !== null ? item.damp ? showHumidity(now) : showTemp(now) : m.isDown(s) ? 'Not responding' : 'No reading'); value.classList.toggle('faded', now === null)
      goal.hidden = !to; if (to) say(goal, `Set to ${showTemp(to)}`); humid.hidden = !item.humidity || wet === null && m.isDown(s); say(humid, wet === null ? 'No humidity reading' : `${showHumidity(wet)} humidity`)
    })
    return el('div', {}, el('dt', { textContent: item.name }), value, goal, humid)
  })))
}
export function tempsPage(sheet, fridge) {
  const { rooms, gear } = buildTemps(live.states, live.reg)
  if (!rooms.length && !gear.length) return sheet('Temperature', '', fridge, el('p', { textContent: 'Home Assistant has no temperature or humidity sensors yet. Add one there and it will appear here.' }))
  return sheet('Temperature', '', el('div', { className: 'cards' }, fridge, rooms.map(r => warmth(r))), gear.length ? [el('h3', { textContent: 'Equipment' }), soft('Readings inside printers and other devices, not the air in the room.'), el('div', { className: 'cards' }, gear.map(g => warmth(g, g.area)))] : [])
}

// ---- The bed ----
const SVG = 'http://www.w3.org/2000/svg'
function bedPicture() {
  const svg = document.createElementNS(SVG, 'svg'), line = document.createElementNS(SVG, 'polyline'), base = document.createElementNS(SVG, 'path')
  svg.setAttribute('viewBox', '0 0 300 116'); svg.setAttribute('class', 'bed-side'); svg.setAttribute('role', 'img'); base.setAttribute('d', 'M20 106H280'); svg.append(base, line)
  return { svg, set(head, foot) {
    const a = head / 100 * 60 * Math.PI / 180, b = foot / 100 * 35 * Math.PI / 180, hip = [120, 90], knee = foot ? [hip[0] + 70 * Math.cos(b), hip[1] - 70 * Math.sin(b)] : [190, 90]
    // Raising the foot lifts the knees first and keeps the lower legs level, as the bed does.
    line.setAttribute('points', [[hip[0] - 96 * Math.cos(a), hip[1] - 96 * Math.sin(a)], hip, knee, [knee[0] + 86, knee[1]]].map(p => p.map(n => n.toFixed(1)).join()).join(' ')); svg.setAttribute('aria-label', `Head ${head}, foot ${foot}, out of 100`)
  } }
}
const level = label => s => m.isDown(s) || !Number.isFinite(Number(s.state)) ? [] : [{ kind: 'range', label, domain: 'number', service: 'set_value', field: 'value', value: Number(s.state), min: s.attributes.min, max: s.attributes.max, step: s.attributes.step || 1, unit: '' }]
const minutesOf = (id, value) => m.minutesLeft({ ...live.states[id], state: String(value) })

// One night's sleep. `get` gives a reading by name, or null.
function nightBox(person, label) {
  const p = person.parts, slept = el('p', { className: 'big-now small' }), hours = soft(), rest = shares([{ name: 'restful', tone: 't-home' }, { name: 'restless', tone: 't-sun' }]), night = el('div', {}, label ? el('h3', { textContent: label }) : null, slept, hours, rest.node), facts = el('dl')
  return { nodes: [night, facts], paint(get, more = []) {
    const num = k => { const v = get(k); return v === null || !Number.isFinite(Number(v)) ? null : Number(v) }, minutes = k => num(k) === null ? null : minutesOf(p[k], num(k)), unit = (k, u) => num(k) === null ? null : `${Math.round(num(k))}${u}`, long = v => v === null ? null : m.duration(v)
    const length = minutes('slept'), good = minutes('restful'), bad = minutes('restless'), from = get('bedtime'), to = get('wake')
    night.hidden = length === null; if (length !== null) say(slept, m.duration(length)); say(hours, from && to ? `${m.clock(new Date(from))} to ${m.clock(new Date(to))}` : ''); rest.node.hidden = good === null || bad === null; if (!rest.node.hidden) rest.paint([good, bad], m.duration)
    facts.replaceChildren(...[...more, pair('Sleep score', unit('score', '')), pair('Heart rate', unit('heart', ' bpm')), pair('Breaths a minute', unit('breaths', '')), pair('Heart rate variability', unit('variability', ' ms')), pair('To fall asleep', long(minutes('falling'))), pair('Out of bed', long(minutes('out')))].filter(Boolean))
  } }
}
function sleeper(person) {
  const p = person.parts, here = el('strong'), setting = el('strong'), firm = p.firmness ? controlSet(p.firmness, level('Firmness')) : null, last = nightBox(person, 'Last sleep'); let seen = ''
  live.onPaint(() => { firm?.paint(); const now = Object.values(p).map(id => live.states[id]?.state).join('|'); if (now === seen) return; seen = now; const at = known(p.inBed); say(here, at === null ? 'No reading' : at === 'on' ? 'In bed' : 'Not in bed'); say(setting, known(p.number) ?? 'No reading'); last.paint(k => known(p[k])) })
  const row = (name, value) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: name })), value)
  return card(person.name, el('ul', {}, p.inBed ? row('Now', here) : null, row('Sleep Number', setting), firm ? el('li', { className: 'row' }, firm.box) : null, p.favorite ? deviceRow(p.favorite, '', 'Favorite') : null, p.air ? deviceRow(p.air, '', 'Responsive Air') : null), last.nodes)
}

// Previous nights, by sleeper: one day in full, or each night of the 7 or 30 days that end on a date. What is being looked at outlives a redraw.
const NIGHTS = { day: 1, week: 7, month: 30 }; let view = 'now', past = null
const shift = (t, days) => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + days) }, today = () => shift(Date.now(), 0), fullDay = t => day(t, { weekday: 'long', month: 'long', day: 'numeric' }), iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function history(bed) {
  past ??= { by: 'week', date: today(), end: today(), live: true, wide: 'week' }
  const title = el('h3'), about = soft(), note = soft(), views = el('div'), date = el('input', { type: 'date', 'aria-label': 'Date', onchange: () => { if (date.value) { const [y, mo, d] = date.value.split('-').map(Number); pick(+new Date(y, mo - 1, d)) } } })
  const move = way => { const n = NIGHTS[past.by]; if (n === 1) pick(shift(past.date, way)); else { const end = Math.min(today(), shift(past.end, way * n)); go({ end, date: end }) } }, step = (sign, way) => el('button', { type: 'button', className: 'btn', textContent: sign, onclick: () => move(way) }), back = step('‹', -1), next = step('›', 1)
  const cards = bed.people.map(person => {
    const box = nightBox(person), none = soft(), score = plotBox('t-use'), rest = plotBox('t-rest'), mean = soft(), rows = el('tbody'), one = el('div', { className: 'pile' }, box.nodes)
    const many = el('div', { className: 'pile' }, el('h3', { textContent: 'Sleep score' }), mean, score.node, el('h3', { textContent: 'Restful and restless sleep' }), el('ul', { className: 'key' }, [['t-home', 'restful'], ['t-sun', 'restless']].map(([tone, name]) => el('li', {}, el('i', { className: tone }), el('span', { textContent: name })))), rest.node, el('details', {}, el('summary', { textContent: 'Show the numbers' }), el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['Day', 'Score', 'Restful', 'Restless'].map(t => el('th', { scope: 'col', textContent: t })))), rows))))
    return { person, box, none, score, rest, mean, rows, one, many, node: card(person.name, none, one, many) }
  })
  let turn = 0, at = Date.now()
  const load = async () => {
    const mine = ++turn, now = new Date(), { by } = past, single = by === 'day', last = single ? past.date : past.end, span = { start: shift(last, 1 - NIGHTS[by]), end: shift(last, 1) }; cards.forEach(c => c.node.classList.add('busy'))
    try {
      const got = await askAll(nightRequests(bed.people, span, now)); if (mine !== turn || !title.isConnected) return
      let timed = true
      for (const c of cards) {
        const p = c.person.parts, days = nightsOf(c.person, span, got, live.states, now), minutes = (n, k) => n?.[k] === undefined ? null : minutesOf(p[k], n[k]), slept = days.filter(d => d.night?.slept !== undefined)
        c.none.hidden = slept.length > 0; say(c.none, single ? 'No sleep was recorded for this day.' : 'No sleep was recorded for these days.'); c.one.hidden = !single; c.many.hidden = single || !slept.length
        if (single) { const { night } = days[0]; if (slept.length && !night.wake) timed = false; c.box.paint(k => night?.[k] ?? null, [pair('Sleep Number', night?.number === undefined ? null : String(Math.round(night.number)))]); continue }
        if (!slept.length) continue
        const scores = slept.filter(d => d.night.score !== undefined), open = x => pick(x.span.start, 'day'), tick = t => by === 'week' ? day(t, { weekday: 'short' }) : day(t, { day: 'numeric' }), each = (value, more) => days.map(d => ({ t: d.start, name: fullDay(d.start), span: d, v: value(d), ...more?.(d) })), sum = d => { const a = minutes(d.night, 'restful'), b = minutes(d.night, 'restless'); return a === null || b === null ? null : (a + b) / 60 }
        say(c.mean, scores.length ? `Average ${Math.round(scores.reduce((s, d) => s + d.night.score, 0) / scores.length)} over ${scores.length === 1 ? '1 night' : `${scores.length} nights`}. Select a bar for that night’s details.` : '')
        c.score.draw({ kind: 'bars', points: each(d => d.night?.score ?? null), full: 100, unit: 'Score', show: v => String(Math.round(v)), tick, label: `${c.person.name}’s sleep score each night`, pick: open })
        c.rest.draw({ kind: 'bars', points: each(sum, d => sum(d) === null ? {} : { part: minutes(d.night, 'restful') / 60, says: `${m.duration(minutes(d.night, 'restful'))} restful, ${m.duration(minutes(d.night, 'restless'))} restless` }), unit: 'Hours', show: v => m.duration(Math.round(v * 60)), tick, label: `${c.person.name}’s restful and restless sleep each night`, pick: open })
        c.rows.replaceChildren(...[...slept].reverse().map(d => el('tr', {}, el('th', { scope: 'row' }, el('button', { type: 'button', className: 'opens', textContent: dated(d.start, { weekday: 'short' }), onclick: () => pick(d.start, 'day') })), [d.night.score === undefined ? null : String(Math.round(d.night.score)), ...['restful', 'restless'].map(k => { const v = minutes(d.night, k); return v === null ? null : m.duration(v) })].map(v => el('td', { textContent: v ?? 'No data' })))))
      }
      say(note, timed ? '' : 'Bedtime and wake time are kept for about 10 days. The other readings stay.')
    } catch { if (mine === turn && title.isConnected) say(note, 'The sleep history could not be loaded. It will be tried again in a few minutes.') }
    if (mine === turn) cards.forEach(c => c.node.classList.remove('busy'))
  }
  // A day inside the week or month already shown keeps it, so going back shows the same nights.
  const pick = (t, by = past.by) => { const n = NIGHTS[by === 'day' ? past.wide : by], held = by === 'day' && t <= past.end && t >= shift(past.end, 1 - n); go({ by, date: t, end: held ? past.end : t }) }
  const go = to => { past = { ...past, ...to }; if (past.by !== 'day') past.wide = past.by; past.live = past.end === today(); refresh() }
  function refresh() {
    const now = today(); if (past.live && past.end !== now) { if (past.date === past.end) past.date = now; past.end = now }
    const { by, end } = past, single = by === 'day', shown = single ? past.date : end, held = views.contains(document.activeElement), step = { day: 'day', week: '7 days', month: '30 days' }[by]
    date.max = iso(Date.now()); date.value = iso(shown); next.disabled = shown >= now; back.setAttribute('aria-label', `Previous ${step}`); next.setAttribute('aria-label', `Next ${step}`)
    views.replaceChildren(picks('What to show', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], by, id => go({ by: id }))); if (held) views.querySelector('[aria-pressed=true]').focus()
    say(title, single ? fullDay(shown) : `${dated(shift(end, 1 - NIGHTS[by]))} to ${dated(end)}`); say(about, single ? 'The sleep that ended on this day.' : 'Each night is listed by the day it ended.'); load()
  }
  setTimeout(refresh); live.onPaint(() => { if (title.isConnected && live.online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); refresh() } })
  return [card('Previous nights', el('div', { className: 'fields' }, el('div', { className: 'field' }, el('span', { textContent: 'Show', 'aria-hidden': 'true' }), views), el('div', { className: 'field' }, el('span', { textContent: 'Date', 'aria-hidden': 'true' }), date)), el('div', { className: 'period' }, back, title, next), about, note), el('div', { className: 'cards halves' }, cards.map(c => c.node))]
}

export function sleepPage(sheet) {
  const { beds } = live.kit
  if (!beds.length) return sheet('Sleep Number', '', el('p', { textContent: 'No Sleep Number bed found in Home Assistant. Once one is set up there, it appears here.' }))
  const views = el('div', { className: 'views' }, picks('View', [['now', 'Now'], ['history', 'History']], view, to => { view = to; live.build(true); document.querySelector('.views [aria-pressed=true]')?.focus() })), named = bed => beds.length > 1 ? el('h3', { textContent: bed.name }) : null
  if (view === 'history') return sheet('Sleep Number', '', views, beds.map(bed => [named(bed), history(bed)]))
  return sheet('Sleep Number', '', views, beds.map(bed => {
    const sides = bed.sides.map(s => {
      const pic = bedPicture(), p = s.parts, sets = [p.head && controlSet(p.head, level('Head')), p.foot && controlSet(p.foot, level('Foot'))].filter(Boolean)
      live.onPaint(() => { pic.svg.toggleAttribute('hidden', !p.head && !p.foot); pic.set(Number(known(p.head)) || 0, Number(known(p.foot)) || 0); sets.forEach(x => x.paint()) })
      return card(s.title, pic.svg, el('ul', {}, sets.map(x => el('li', { className: 'row' }, x.box)), p.preset ? deviceRow(p.preset, '', 'Preset') : null))
    })
    const rest = bed.rest.map(r => deviceRow(r.id, '', r.name, r.name === 'Calibrate' ? s => m.controlsFor(s).map(c => ({ ...c, label: 'Start', confirm: 'Calibrate the bed? Nobody should be lying on it.' })) : undefined))
    return [named(bed), el('div', { className: 'cards halves' }, bed.paired ? bed.people.map((p, i) => el('div', { className: 'pile' }, sleeper(p), sides[i])) : [bed.people.map(sleeper), sides]), rest.length ? card('Whole bed', el('ul', {}, rest)) : null]
  }))
}

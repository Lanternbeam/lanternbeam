// The Bambu Lab page: each printer with its controls, filament and power plug.
import { live } from '/command/live.js'
import { art, el, say } from '/command/ui.js'
import { card, controlSet, deviceRow, extra, listed, picture, soft, toggle, watt } from '/command/controls.js'
import { askAll, dated, energyExplorer } from '/command/energy.js'
import * as m from '/model.js'
import * as power from '/power.js'

const opened = new Set()
const energy = v => v === null ? 'No reading' : v > 0 && v < .1 ? `${Math.max(1, Math.round(v * 1000))} Wh` : `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)} kWh`
const shortName = p => p.model || p.name, stationName = s => listed(s.printers.map(shortName))

// Turning a printer's power off always asks, and says so when a print would end.
export const powerQuestion = (printers, states) => { const who = stationName({ printers }), busy = printers.filter(p => m.printerView(p, states).active).map(shortName); return `${busy.length ? `${listed(busy)} ${busy.length > 1 ? 'are' : 'is'} in the middle of a print, and this would end it. ` : ''}Turn off power to ${who}?` }
export function plugSwitch({ plug, printers }) {
  const t = toggle(`Power to ${stationName({ printers })}`, () => live.states[plug.id].state !== 'on' ? live.control(plug.id, { domain: 'switch' }, 'turn_on') : live.control(plug.id, { domain: 'switch', label: 'Turn off', confirm: powerQuestion(printers, live.states) }, 'turn_off'))
  live.onPaint(() => { const s = live.states[plug.id]; t.paint(s?.state === 'on', m.isDown(s)) }); return t.node
}

// The color's name beside the spool that was picked. It closes on a click elsewhere or Escape.
function showColor(from, tray) {
  const box = document.getElementById('color'), at = from.getBoundingClientRect(), chip = el('i', { className: 'chip' }); chip.style.background = tray.color
  box.replaceChildren(chip, el('div', {}, el('strong', { textContent: tray.colorName || m.plainColor(tray.color) }), soft(tray.colorName ? tray.name : `${tray.name}. This is only the closest plain color. The printer doesn’t report the maker’s name for this spool.`), soft(`Color code ${tray.code}`)))
  box.showPopover({ source: from }); box.style.left = `${Math.max(12, Math.min(at.left, innerWidth - box.offsetWidth - 12))}px`; box.style.top = `${at.bottom + 6 + box.offsetHeight > innerHeight ? at.top - box.offsetHeight - 6 : at.bottom + 6}px`
}

// The printer's picture. The lit one lies over the dark one and fades in with the light inside the printer.
function machine(printer) {
  const name = m.printerPicture(printer.model); if (!name) return null
  const side = state => el('img', { src: `/printers/${name}-${state}.webp`, alt: '', width: 900, height: 900, decoding: 'async' }), lit = side('on'), box = el('div', { className: 'machine-pic', role: 'img' }, side('off'), lit); lit.className = 'lit'
  live.onPaint(() => { const on = m.printerLit(printer, live.states); box.classList.toggle('on', on); box.setAttribute('aria-label', `${printer.model} with its light ${on ? 'on' : 'off'}`) })
  return box
}

function printerCard(printer) {
  const p = printer.parts, is = el('strong'), pct = el('p', { className: 'big-now' }), fill = el('i'), track = el('span', { className: 'track' }, fill), task = el('p', { className: 'task' }), when = soft(), layer = soft(), heats = el('dl'), units = el('div', { className: 'units' })
  const act = (key, label, confirm) => el('button', { type: 'button', className: `btn${key === 'stop' ? ' danger' : ''}`, textContent: label, onclick: () => live.control(p[key], { domain: 'button', label, confirm }, 'press') })
  const pause = act('pause', 'Pause'), resume = act('resume', 'Resume'), stop = act('stop', 'Stop print', `Stop the print on ${printer.name}? It can’t be resumed.`), none = soft('Home Assistant has no pause or stop control for this printer. Some printer firmware blocks it.'), speed = p.speed ? controlSet(p.speed) : null, speedRow = speed && el('label', { className: 'field' }, el('span', { textContent: 'Print speed' }), speed.box)
  let shown = '', hot = ''
  live.onPaint(() => {
    const v = m.printerView(printer, live.states), on = v.progress !== null
    say(is, v.stage ? `${v.status}: ${v.stage}` : v.status); is.dataset.tone = ['failed', 'pause', 'paused', 'offline'].includes(v.raw) ? 'warn' : v.active ? 'ok' : ''
    pct.hidden = track.hidden = !on; say(pct, `${Math.round(v.progress ?? 0)}%`); fill.style.width = `${v.progress ?? 0}%`; say(task, v.task || ''); task.hidden = !v.task
    say(when, v.left ? `${m.duration(v.left)} left, done about ${m.clock(v.done)}` : ''); when.hidden = !v.left; say(layer, v.layers ? `Layer ${v.layer ?? 0} of ${v.layers}` : ''); layer.hidden = !v.layers || !v.online
    pause.hidden = live.viewOnly || !v.canPause; resume.hidden = live.viewOnly || !v.canResume; stop.hidden = live.viewOnly || !v.canStop; none.hidden = live.viewOnly || !v.noControls; if (speed) { speed.paint(); speedRow.hidden = !v.active }
    const facts = m.printerFacts(printer, live.states), temps = JSON.stringify([v.online && v.heats, facts]); if (temps !== hot) { hot = temps; heats.replaceChildren(...(v.online ? v.heats : []).map(x => el('div', {}, el('dt', { textContent: x.label }), el('dd', { textContent: `${x.now}°` }), x.goal ? el('dd', { className: 'soft', textContent: Math.abs(x.now - x.goal) <= 3 ? 'at target' : `target ${x.goal}°` }) : null)), ...facts.map(f => el('div', { className: 'fact' }, el('dt', { textContent: f.label }), el('dd', { textContent: f.value })))) }
    // Rebuilt only when a spool changes, so an open color name or keyboard focus is not lost.
    const spools = JSON.stringify(v.trays); if (spools === shown) return; shown = spools
    units.replaceChildren(...printer.units.map(u => el('section', {}, el('h3', { textContent: u.name }), el('ul', { className: 'spools' }, v.trays.filter(t => u.trays.includes(t.id)).map(t => {
      const chip = el('i', { className: t.color ? 'chip' : 'chip blank' }); if (t.color) chip.style.background = t.color
      return el('li', { className: t.active ? 'active' : '' }, t.color ? el('button', { type: 'button', 'aria-label': `Color of ${t.name}`, 'aria-haspopup': 'dialog', onclick: e => showColor(e.currentTarget, t) }, chip) : chip, el('span', {}, el('b', { textContent: t.name }), el('small', { textContent: [t.active && 'in use', t.left && `${t.left}% left`].filter(Boolean).join(', ') })))
    })))))
  })
  const view = printer.camera && live.states[printer.camera] ? picture(printer.camera, `Camera view of ${printer.name}`, true) : p.picture ? picture(p.picture, `Picture of the model on ${printer.name}`) : null, looks = machine(printer)
  return card(printer.model && !printer.name.includes(printer.model) ? `${printer.name}, ${printer.model}` : printer.name, el('div', { className: 'machine' }, looks, heats), el('div', { className: view || !looks ? 'job' : 'job alone' }, el('div', {}, is, pct, track, task, when, layer, el('div', { className: 'acts' }, pause, resume, stop), none, speedRow), view || (looks ? null : art('printer'))),
    units, printer.lights.length ? el('ul', {}, printer.lights.map(id => deviceRow(id, printer.name))) : null, extra(printer.more, 'More readings'))
}

// The plug: its switch and live draw, and a part that opens with on and off times and energy use.
function plugCard({ plug, printers }) {
  const who = stationName({ printers }), draw = el('strong'), body = el('div', { className: 'plug-more' }), opener = el('button', { type: 'button', className: 'btn', onclick: () => { if (!opened.delete(plug.id)) opened.add(plug.id); show() } })
  const show = () => { const on = opened.has(plug.id); opener.setAttribute('aria-expanded', String(on)); say(opener, on ? 'Hide power history' : 'Power history'); body.hidden = !on; if (on && !body.firstChild) body.append(...plugDetails(plug)); if (!on) body.replaceChildren() }
  live.onPaint(() => { const s = live.states[plug.id], w = power.watts(live.states[plug.power]); say(draw, m.isDown(s) ? 'Plug not responding' : s.state !== 'on' ? 'Power is off' : w === null ? 'Power is on' : `Power is on, drawing ${watt(w)}`); draw.dataset.tone = m.isDown(s) ? 'warn' : s.state === 'on' ? 'ok' : '' })
  show(); return el('section', { className: 'panel card plug' }, el('div', { className: 'plug-now' }, el('span', {}, el('b', { textContent: `${who} power` }), draw), opener, plugSwitch({ plug, printers })), body)
}
function plugDetails(plug) {
  const sum = soft(), times = el('ul', { className: 'times' }), kept = soft(); let at = Date.now(), was = live.states[plug.id]?.state, all = null
  const showTimes = p => {
    if (!all) return
    const stamp = t => `${dated(t, { weekday: 'short' })}, ${new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`, length = s => m.duration(Math.max(1, Math.round((s.end - s.start) / 60000))), same = s => new Date(s.start).toDateString() === new Date(s.end).toDateString()
    const shown = all.filter(s => s.start < p.end && s.end > p.start), on = Math.round(power.onTime(shown, p.start, p.end) / 60000)
    say(sum, !shown.length ? 'No on or off times are kept for this period.' : on ? `On for ${m.duration(on)} in this period.` : 'Not on in this period.')
    times.replaceChildren(...shown.map(s => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: { on: 'On', off: 'Off' }[s.state] || 'No signal' }), el('small', { textContent: `${s.open ? 'Before ' : ''}${stamp(s.start)} to ${s.now ? 'now' : same(s) ? stamp(s.end).split(', ').at(-1) : stamp(s.end)}` })), el('strong', { textContent: `${s.open ? 'at least ' : ''}${length(s)}` }))))
  }
  const use = plug.energy ? energyExplorer({ id: plug.id, verb: 'Used', show: energy, tone: 't-use', changed: showTimes, load: async (span, by, now) => power.useBars(by, plug.energy, span, await askAll(power.useRequests(plug.energy, span, now))) }) : null, period = () => use ? use.chosen() : { start: 0, end: Date.now() }
  const load = async () => { try { const now = new Date(), rows = (await live.conn.sendMessagePromise(power.switchRequest(plug.id, now)))[plug.id]; if (!times.isConnected) return; all = power.stretches(rows, now); showTimes(period()); say(kept, `Home Assistant keeps on and off times for about ${power.KEPT_DAYS} days. Energy totals stay.`) } catch { if (times.isConnected) say(sum, 'The on and off times could not be loaded. They will be tried again in a few minutes.') } }
  setTimeout(load)
  live.onPaint(() => { if (!times.isConnected || !live.online || document.hidden) return; const s = live.states[plug.id]?.state; if (s !== was) { was = s; setTimeout(load, 2000) } if (Date.now() - at > 300000) { at = Date.now(); load() } })
  return [use?.node, el('h3', { textContent: 'On and off times' }), sum, times, kept].filter(Boolean)
}

export function printersPage(sheet) {
  const { stations } = live.kit, total = el('p', { className: 'lead' })
  if (!stations.length) return sheet('Bambu Lab', '', el('p', { textContent: 'No Bambu Lab printers are shown. Add them in Home Assistant, or turn them on in Settings.' }))
  live.onPaint(() => { const n = power.drawNow(stations, live.states); total.hidden = !stations.some(s => s.plug?.power); say(total, n.total === null ? 'No power reading' : `${watt(n.total)} for all printers`) })
  return sheet('Bambu Lab', '', total, el('div', { className: 'stations' }, stations.map(s => el('div', { className: 'station' }, s.plug ? plugCard(s) : null, s.printers.map(printerCard)))))
}

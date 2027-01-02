// The widgets that someone can add to the dashboard, beside those it always had, which app.js draws. What is in the list, and where each stands, is in the shared widgets.js.
import { live } from '/command/live.js'
import { el, icon, say } from '/command/ui.js'
import { cameraView, leftCameras } from '/command/cams.js'
import { toggle } from '/command/controls.js'
import { skyOf } from '/command/house.js'
import { camerasNow } from '/dashboard.js'
import { byFloor } from '/lights.js'
import * as m from '/model.js'
import { readHumidity, readTemp, showHumidity, showTemp } from '/temperature.js'
import { days, forecastType, openItems } from '/widgets.js'

const soft = words => el('p', { className: 'soft', textContent: words })
const byName = ids => [...ids].sort((a, b) => m.nameOf(live.states[a]).localeCompare(m.nameOf(live.states[b]), undefined, { numeric: true }))
// Draws a list again only when what it says has changed.
function redrawn(node, keyOf, draw) { let had = null; live.onPaint(() => { const now = keyOf(), key = JSON.stringify(now); if (key === had) return; had = key; node.replaceChildren(...[draw(now)].flat().filter(Boolean)) }); return node }

// Lists and forecasts arrive by themselves once someone asked for them. Each is asked for once, and the connection asks again after it was lost.
const feeds = new Map()
function feed(key, question, read) {
  if (!feeds.has(key)) {
    const box = { got: null, failed: false }; feeds.set(key, box)
    live.conn.subscribeMessage(v => { box.got = read(v); box.failed = false; live.paint() }, question).catch(() => { box.failed = true; feeds.delete(key); live.paint() })
    return box
  }
  return feeds.get(key)
}

const lists = () => Object.keys(live.states).filter(id => m.domainOf(id) === 'todo' && !live.reg.entities.find(e => e.entity_id === id)?.hidden_by)
const scenes = () => byName(new Set(live.kit.rooms.flatMap(r => r.scenes)))
const warm = () => live.kit.temps.rooms.filter(r => r.id && r.items.some(i => m.domainOf(i.id) !== 'weather'))
const watched = () => { const own = new Set(live.reg.entities.filter(e => m.domainOf(e.entity_id) === 'event' && ['motion', 'doorbell'].includes(live.states[e.entity_id]?.attributes.device_class)).map(e => e.device_id).filter(Boolean)); return live.reg.entities.some(e => live.kit.cameras.includes(e.entity_id) && own.has(e.device_id)) }
const asleep = () => live.kit.beds.flatMap(b => b.people).filter(p => p.parts.score || p.parts.slept)
const inBed = id => { const s = live.states[id]; return m.isDown(s) || !Number.isFinite(Number(s.state)) ? null : Number(s.state) }

// Which of these a home has. One that isn't here always is.
// A sign for each look. `jarvis` and `starwars` are names some pages use for theirs.
const THEMES = { original: 'house', command: 'cpu', jarvis: 'cpu', wizard: 'sparkles', galaxy: 'globe', starwars: 'globe' }
export const HERE = {
  themes: () => live.themes.list.length > 1,
  forecast: () => !!forecastType(live.states[live.kit.weather]), bulbs: () => live.kit.lights.rooms.length > 0, warmth: () => warm().length > 0,
  scenes: () => !live.viewOnly && scenes().length > 0, watch: watched, todo: () => lists().length > 0, night: () => asleep().length > 0,
}

// What stands in each panel, below its title.
export const DRAW = {
  themes: () => el('div', { className: `quicks of-${live.themes.list.length}` }, live.themes.list.map(([id, name]) => el('button', { type: 'button', 'aria-pressed': String(id === live.themes.now), onclick: async e => {
    if (id === live.themes.now) return; const b = e.currentTarget; b.disabled = true; try { await live.themes.pick(id) } catch { b.disabled = false; live.notice('That did not work. Check your connection and try again.') }
  } }, icon(THEMES[id] || 'palette'), el('span', { textContent: name })))),
  clock() {
    const time = el('time', { className: 'hands' }), date = el('p')
    live.onPaint(() => { const now = new Date(); say(time, now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); say(date, now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })) })
    return [time, date]
  },
  forecast() {
    const id = live.kit.weather, type = forecastType(live.states[id]), box = el('div', { className: 'outlook' }), deg = v => v === null ? '–' : `${Math.round(v)}°`
    return redrawn(box, () => { const f = feed(`forecast ${id} ${type}`, { type: 'weather/subscribe_forecast', entity_id: id, forecast_type: type }, v => v.forecast || []); return f.failed ? 'The forecast could not be loaded.' : f.got ? days(f.got, type) : 'Loading' },
      now => typeof now === 'string' ? soft(now) : !now.length ? soft('There is no forecast right now.') : now.map(d => { const [sign, words] = skyOf(d.sky); return el('div', { title: words }, el('b', { textContent: new Date(d.at).toLocaleDateString([], { weekday: 'short' }) }), icon(sign), el('span', { className: 'hidden-words', textContent: words }), el('strong', { textContent: deg(d.high) }), el('span', { textContent: deg(d.low) }), el('small', { textContent: d.rain ? `${Math.round(d.rain)}% rain` : '' })) }))
  },
  bulbs() {
    return el('ul', { className: 'listed' }, byFloor(live.kit.lights.rooms, live.reg).flatMap(f => f.rooms).map(r => {
      const note = el('small'), lit = () => r.lights.filter(id => live.states[id]?.state === 'on'), t = toggle(`All lights in ${r.name}`, () => { const on = lit(), ids = on.length ? on : r.lights.filter(id => !m.isDown(live.states[id])); if (ids.length) live.send(ids, m.lightDomain(ids), on.length ? 'turn_off' : 'turn_on') })
      live.onPaint(() => { const on = lit().length, n = r.lights.length, down = r.lights.every(id => m.isDown(live.states[id])); say(note, down ? 'Not responding' : on ? n > 1 ? `${on} of ${n} on` : 'On' : 'Off'); t.paint(on > 0, down, r.lights.some(id => live.states[id]?.waiting)) })
      return el('li', { className: 'row' }, el('span', {}, el('b', { textContent: r.name }), note), t.node)
    }))
  },
  warmth() {
    return el('ul', { className: 'listed' }, warm().map(r => {
      const is = el('strong'), items = r.items.filter(i => m.domainOf(i.id) !== 'weather'), first = (list, read) => list.map(read).find(v => v !== null && v !== undefined)
      live.onPaint(() => { const t = first(items.filter(i => !i.damp), i => readTemp(live.states[i.id], live.reg.unit)), d = first(items, i => readHumidity(live.states[i.humidity || (i.damp ? i.id : '')])); say(is, [t && showTemp(t), d !== undefined && showHumidity(d)].filter(Boolean).join(', ') || 'No reading') })
      return el('li', { className: 'row' }, el('span', {}, el('b', { textContent: r.name })), is)
    }))
  },
  scenes: () => el('div', { className: 'scene-row' }, scenes().map(id => el('button', { type: 'button', className: 'btn', textContent: m.nameOf(live.states[id]), onclick: async e => { const b = e.currentTarget; b.disabled = true; await live.control(id, { domain: 'scene' }, 'turn_on'); b.disabled = false } }))),
  watch() {
    const box = el('div', { className: 'watching' }); let had = null
    live.onPaint(() => {
      const now = camerasNow(live.states, live.reg, live.moved).filter(c => live.kit.cameras.includes(c.id)).slice(0, 2).map(c => c.id).sort(), key = now.join(); if (key === had) return
      had = key; box.replaceChildren(...now.length ? now.map(cameraView) : [soft('No camera saw anything in the last 10 minutes.')]); leftCameras()
    })
    return box
  },
  todo() {
    const all = byName(lists())
    return el('div', { className: 'listed' }, all.map(id => {
      const box = el('ul'), may = !live.viewOnly && (live.states[id].attributes.supported_features & 4)
      redrawn(box, () => { const f = feed(`todo ${id}`, { type: 'todo/item/subscribe', entity_id: id }, v => v.items || []); return f.failed ? 'This list could not be loaded.' : f.got ? openItems(f.got).map(i => [i.uid, i.summary, i.due || '']) : 'Loading' }, now => typeof now === 'string' ? el('li', { className: 'soft', textContent: now }) : !now.length ? el('li', { className: 'soft', textContent: 'Nothing left to do.' }) : now.map(([uid, what, due]) => {
        const words = [el('b', { textContent: what }), due ? el('small', { textContent: `By ${new Date(due.length > 10 ? due : due + 'T12:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}` }) : null]
        return el('li', { className: 'row' }, may ? el('button', { type: 'button', className: 'tick', 'aria-label': `Done: ${what}`, onclick: async e => { const b = e.currentTarget; b.disabled = true; await live.control(id, { domain: 'todo' }, 'update_item', { item: uid || what, status: 'completed' }); b.disabled = false } }, el('i'), el('span', {}, words)) : el('span', {}, words))
      }))
      return [all.length > 1 ? el('h3', { textContent: m.nameOf(live.states[id]) }) : null, box]
    }))
  },
  night() {
    return el('div', { className: 'sleepers' }, asleep().map(p => {
      const score = el('strong'), hours = el('small')
      live.onPaint(() => { const n = p.parts.score ? inBed(p.parts.score) : null, slept = p.parts.slept && inBed(p.parts.slept) !== null ? m.minutesLeft(live.states[p.parts.slept]) : null; say(score, n === null ? '–' : Math.round(n)); say(hours, slept === null ? 'No reading' : m.duration(slept)) })
      return el('div', {}, el('span', { textContent: p.name.split(' ')[0] }), score, hours)
    }))
  },
}

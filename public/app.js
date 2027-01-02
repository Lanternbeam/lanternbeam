import { createConnection, subscribeEntities, callService } from '/vendor/haws/index.js'
import { ERR_INVALID_AUTH } from '/vendor/haws/errors.js'
import { eventWords, spentWords, timeWords, visitRecorder, whenWords } from '/activity.js'
import { activityPost, camerasPost, currentLogin, forget, housePost, mapPost, planPost, settingsPost, signIn } from '/auth.js'
import * as m from '/model.js'
import { buildLights, byFloor } from '/lights.js'
import { nightRequests, nightsOf, twoSides } from '/bed.js'
import * as sun from '/solar.js'
import { drawChart } from '/chart.js'
import * as power from '/power.js'
import * as per from '/periods.js'
import * as ppl from '/people.js'
import { fridgeNow } from '/fridge.js'
import { ahead, asksFor, carried, press, refused, settle } from '/pressed.js'
import * as set from '/settings.js'
import { allows } from '/maps.js'
import { roomsFor } from '/maphelp.js'
import { mapHelp } from '/maphelpview.js'
import { fold, many } from '/folds.js'
import { aboutLogo, loadLogo, logoSettings, logoState, openLogo } from '/logoview.js'
import { doorsOn } from '/map.js'
import { noteDoor, WALKS } from '/steps.js'
import { cardsOf, startOf, drawn, homeFor, tabsOf } from '/custom.js'
import * as dash from '/dashboard.js'
import { mapPage, openAt, placeNow } from '/mapview.js'
import { house3dPage, openAt as openIn3d, placeNow as placeIn3d } from '/house3dview.js'
import { calendarHere, calendarPage, calendarSettings, calendarState, loadCalendar, todayCard, todayHere } from '/calview.js'
import { lookForUpdate, running, updateBadge, versionLine } from '/updateview.js'
import { liveView } from '/camera.js'
import { about as aboutLook, lookButtons, looksFrom, pick } from '/look.js'
import * as cams from '/cameras.js'
import { buildTemps, goalOf, readHumidity, readTemp, showHumidity, showTemp } from '/temperature.js'

// The address holds the page and, for Rooms and Map, the room: #rooms/kitchen.
function whereTo() { const [p, r] = location.hash.slice(1).split('/'); return [['rooms', 'map', 'map3d', 'lights', 'temps', 'printers', 'solar', 'bed', 'people', 'settings', 'calendar'].includes(p) || /^custom-/.test(p) ? p : 'dash', r === undefined ? null : decodeURIComponent(r)] }
const $ = id => document.getElementById(id), main = $('main')
// allStates and allReg are what Home Assistant sent. states and reg leave out the cameras a view only person may not see here, and every tab uses those.
let auth, conn, allStates = {}, allReg = null, states = {}, reg = null, [page, room] = whereTo(), online = false, filter = ''
let me = null, viewOnly = false, people = null, visits = null, recorder = null
// Which cameras view only people see: see /cameras.js. undefined until it is loaded, false when that failed.
let allowed, savingCameras = false
// What was chosen in the Settings tab, and the equipment that is found and turned on. settingsFailed keeps a choice that couldn't be loaded from being saved over.
// The map of the home: null when there is none, undefined when it couldn't be loaded.
let homeMap
// The 3D map, in the same way.
let house3d
if (page === 'map') { openAt(room); room = null }
if (page === 'map3d') { openIn3d(room); room = null }
let begin = {}, kept = null, settings = set.withDefaults(), settingsFailed = false, savingSettings = false, kit = null
let painters = [], shape = '', floor = '', recent = '6h', bedView = 'now', pastNight = { by: 'week' }
const opened = new Set(), looks = new Map(), moved = new Map(), swung = new Map(), cameras = new Map(), cameraKinds = new Map()

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v)
    else if (k in node && k !== 'list') node[k] = v
    else if (v != null) node.setAttribute(k, v)
  }
  node.append(...kids.filter(k => k != null))
  return node
}
const text = (node, value) => { if (node.textContent !== value) node.textContent = value }

let noticeTimer
function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').textContent = message; $('notice').hidden = false
  noticeTimer = setTimeout(() => { $('notice').hidden = true }, 8000)
}

function ask(question, yes) {
  return new Promise(done => {
    const box = $('ask')
    $('ask-text').textContent = question; $('ask-yes').textContent = yes
    box.returnValue = ''
    $('ask-yes').onclick = () => box.close('yes')
    $('ask-no').onclick = () => box.close('')
    box.onclose = () => done(box.returnValue === 'yes')
    box.showModal(); $('ask-no').focus()
  })
}

// Presses that the devices haven't confirmed yet: see /pressed.js.
const pressed = new Map()
function redraw() { sift(); outline() === shape ? paint() : build() }

async function send(id, control, service, data = {}) {
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  if (control.confirm && !await ask(control.confirm, control.label)) return
  // The device may have changed or the connection dropped while the question was open.
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  const to = asksFor(control, service, data), made = to ? press(pressed, id, to, allStates) : []
  if (made.length) redraw()
  try { await callService(conn, control.domain, service, data, { entity_id: id }); carried(made) }
  catch (e) {
    if (made.length) { refused(pressed, made); redraw() }
    if (ppl.isRefusal(e)) { if (!me?.is_admin && !viewOnly) { viewOnly = true; sift(); build(); loadAllowed().then(changed => { if (changed) build() }) } return notice('Your account is view only, so it can’t control anything here.') }
    notice(`${states[id] ? m.nameOf(states[id]) : 'That device'} did not respond to that. ${e?.message || ''}`.trim())
  }
}

// Builds the controls for one device again only when what it offers changes, so a slider is never replaced mid-drag.
function controlSet(id, offered = m.controlsFor) {
  const controls = s => viewOnly ? ppl.asReadings(offered(s)) : offered(s)
  const box = el('div', { className: 'controls' })
  let made = '', parts = []
  const build = list => {
    parts = []
    const nodes = list.map((c, i) => {
      const now = () => controls(states[id])[i] || c, name = m.nameOf(states[id])
      if (c.kind === 'said') { const out = el('span', { className: 'said' }); parts.push(v => text(out, v.text)); return out }
      if (c.kind === 'toggle') {
        const b = el('button', { className: 'switch', role: 'switch', 'aria-label': name, onclick: () => send(id, c, now().on ? c.offService : c.onService) }, el('span'))
        parts.push(v => { b.setAttribute('aria-checked', String(v.on)); b.classList.toggle('waiting', !!states[id]?.waiting) }); return b
      }
      if (c.kind === 'button') {
        const b = el('button', { textContent: c.label, 'aria-label': `${c.label} ${name}`, onclick: () => send(id, now(), c.service) })
        parts.push(v => { b.disabled = !!v.off }); return b
      }
      if (c.kind === 'range') {
        const out = el('output'), input = el('input', { type: 'range', min: c.min, max: c.max, step: c.step, 'aria-label': `${c.label}, ${name}` })
        let held = false
        input.addEventListener('input', () => { held = true; text(out, input.value + c.unit) })
        input.addEventListener('change', () => { held = false; send(id, c, c.service, { [c.field]: Number(input.value) * (c.scale || 1) }) })
        parts.push(v => { if (!held) { input.value = v.value; text(out, v.value + c.unit) } })
        return el('label', { className: 'range' }, el('span', { textContent: c.label }), input, out)
      }
      if (c.kind === 'step') {
        const out = el('output'), round = n => Number(n.toFixed(4))
        let wanted = null, timer
        const move = by => {
          const v = now(), next = round(Math.min(v.max, Math.max(v.min, (wanted ?? v.value) + by * v.step)))
          wanted = next; text(out, next + c.unit); clearTimeout(timer)
          timer = setTimeout(() => { wanted = null; send(id, c, c.service, { [c.field]: next }) }, 700)
        }
        parts.push(v => { if (wanted === null) text(out, v.value + c.unit) })
        return el('div', { className: 'step', role: 'group', 'aria-label': name }, el('button', { textContent: '−', 'aria-label': `Lower ${name}`, onclick: () => move(-1) }), out, el('button', { textContent: '+', 'aria-label': `Raise ${name}`, onclick: () => move(1) }))
      }
      if (c.kind === 'colors') {
        const swatches = c.options.map(o => { const dot = el('i'); dot.style.background = o.css; return el('button', { 'aria-label': `${o.name}, ${name}`, title: o.name, onclick: () => send(id, c, c.service, o.data) }, dot) })
        parts.push(v => swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(i === v.value))))
        return el('div', { className: 'colors', role: 'group', 'aria-label': `Color, ${name}` }, ...swatches)
      }
      const s = el('select', { 'aria-label': c.label === name ? name : `${c.label}, ${name}`, onchange: () => send(id, c, c.service, { [c.field]: s.value }) }, ...c.options.map(o => el('option', { value: o, textContent: o.charAt(0).toUpperCase() + o.slice(1).replaceAll('_', ' ') })))
      parts.push(v => { if (document.activeElement !== s) s.value = v.value }); return s
    })
    const ranges = nodes.filter((_, i) => ['range', 'colors'].includes(list[i].kind))
    box.replaceChildren(...(ranges.length ? [el('div', { className: 'acts' }, ...nodes.filter(n => !ranges.includes(n))), ...ranges] : nodes))
  }
  const paint = () => {
    const state = states[id], list = m.isDown(state) ? [] : controls(state)
    const key = JSON.stringify(list.map(c => [c.kind, c.label, c.service, c.min, c.max, c.options]))
    if (key !== made) { made = key; build(list) }
    list.forEach((c, i) => parts[i](c))
  }
  return { box, paint }
}

function deviceRow(id, within = '', label = '', controls) {
  const name = el('span', { className: 'name' }), note = el('span', { className: 'note' }), { box, paint } = controlSet(id, controls), row = el('li', { className: 'row' }, el('div', { className: 'who' }, name, note), box)
  let seen
  painters.push(() => {
    if (seen === states[id]) return
    seen = states[id]
    if (!seen || viewOnly && ppl.onlyActs(id)) { row.hidden = true; return }
    row.hidden = false; row.classList.toggle('down', m.isDown(seen))
    const full = m.nameOf(seen)
    text(name, label || (within && full.startsWith(within + ' ') ? full.slice(within.length + 1) : full)); text(note, m.detail(seen)); paint()
  })
  return row
}

function readingRow(id) {
  const name = el('dt'), value = el('dd'), row = el('div', {}, name, value)
  let seen
  painters.push(() => {
    if (seen === states[id]) return
    seen = states[id]; row.hidden = !seen
    if (seen) { text(name, m.nameOf(seen)); text(value, m.describe(seen)); row.classList.toggle('down', m.isDown(seen)) }
  })
  return row
}
const readings = ids => el('dl', { className: 'readings' }, ...ids.map(readingRow))
const extra = (ids, label) => ids.length ? el('details', {}, el('summary', { textContent: `${label} (${ids.length})` }), readings(ids)) : null

// A still picture that is fetched again every 10 seconds while it can be seen.
function picture(id, alt, live) {
  const img = el('img', { alt, className: 'shot', hidden: true }); let last = '', at = 0
  img.addEventListener('error', () => { img.hidden = true }); img.addEventListener('load', () => { img.hidden = false })
  painters.push(() => {
    const s = states[id], path = m.isDown(s) ? null : s.attributes.entity_picture
    if (typeof path !== 'string' || !path.startsWith('/')) { img.hidden = true; last = ''; return }
    if (path === last && !(live && !document.hidden && Date.now() - at > 10000)) return
    last = path; at = Date.now(); img.src = auth.data.hassUrl + path + (live ? `${path.includes('?') ? '&' : '?'}at=${at}` : '')
  })
  return img
}

const fridgeOff = alert => `Turn off power to the refrigerator? Food can spoil. ${alert?.state === 'on' ? `The automation “${m.nameOf(alert)}” is on in Home Assistant and may turn it back on.` : 'Nothing will turn it back on by itself.'}`
function fridgeSwitch(fridge) {
  const flip = el('button', { className: 'switch', role: 'switch', 'aria-label': 'Power to the refrigerator', onclick: () => states[fridge.plug]?.state === 'on'
    ? send(fridge.plug, { domain: 'switch', label: 'Turn off', confirm: fridgeOff(states[fridge.alert]) }, 'turn_off') : send(fridge.plug, { domain: 'switch' }, 'turn_on') }, el('span'))
  painters.push(() => { const s = states[fridge.plug]; flip.hidden = viewOnly || !['on', 'off'].includes(s?.state); flip.setAttribute('aria-checked', String(s?.state === 'on')) })
  return flip
}
function fridgeCard(fridge) {
  const title = el('p', { className: 'hero' }), note = el('p', { className: 'sum' }), facts = el('dl', { className: 'heats' })
  const box = el('section', { className: 'panel fridge' }, el('div', { className: 'head' }, el('h2', { textContent: 'Refrigerator' }), fridgeSwitch(fridge)), el('div', { className: 'fridge-now' }, title, note), facts)
  let seen = ''
  painters.push(() => {
    const now = fridgeNow(fridge, states), key = JSON.stringify(now)
    if (key === seen) return
    seen = key; box.classList.toggle('alarm', !now.ok); text(title, now.title); text(note, now.note)
    facts.replaceChildren(...[...now.temps.map(t => fact(t.label, t.value)), fact('Doors', now.doors), fact('Alerts', now.alerts)].filter(Boolean))
  })
  return box
}

// A camera plays live by itself while its room is open. It stops when the room is left, the page is hidden, or nobody has touched the page for a while, because Google limits live views and some cameras run on a battery.
const IDLE_STOP = 15 * 60000
let touched = Date.now()
for (const kind of ['pointerdown', 'keydown', 'scroll']) addEventListener(kind, () => { touched = Date.now() }, { passive: true })
const SAYS = { starting: 'Starting the live view…', failed: 'The live view didn’t start. The camera may be off or busy.', idle: '', paused: 'Paused after 15 minutes without use.', tap: 'Your browser is holding the video back.', live: '', down: 'Not responding' }
const PRESS = { waiting: 'This one first', failed: 'Try again', paused: 'Keep watching', tap: 'Play' }
const waits = s => s > 1 ? `Starts in ${s} seconds. Google allows only a few a minute.` : SAYS.starting
// Ending a view and starting it again costs two of those, so a view that was just left plays on for a minute in case someone comes back.
const KEEP = 60000
function cameraView(id) {
  let cam = cameras.get(id)
  if (cam) { cam.left = 0; if (cam.view.state === 'live') setTimeout(cam.view.play); return cam }
  const video = el('video', { className: 'shot', muted: true, autoplay: true, playsInline: true, controls: true, hidden: true, 'aria-label': `Live view, ${m.nameOf(states[id])}` })
  const said = el('p'), press = el('button', { onclick: () => { touched = Date.now(); if (cam.view.state === 'tap') cam.view.play(); else if (['failed', 'waiting'].includes(cam.view.state)) cam.view.start(0, true); paint() } }), over = el('div', { className: 'over' }, said, press), still = el('div'), note = el('span')
  // iPhones only start a video by themselves when it is marked silent and laid out on the page, so the message covers it instead of hiding it.
  video.setAttribute('muted', '')
  const say = (words, label = '') => { text(said, words); text(press, label); press.hidden = !label; over.hidden = !words && !label }
  cam = { note, left: 0, tick: null, node: el('figure', { className: 'camera' }, el('div', { className: 'screen' }, video, still, over), el('figcaption', {}, el('span', { textContent: m.nameOf(states[id]) }), note)), view: liveView(conn, id, video, (state, seconds) => say(state === 'waiting' ? waits(seconds) : SAYS[state], PRESS[state]), allReg?.entities.find(e => e.entity_id === id)?.platform === 'nest') }
  cameras.set(id, cam); say(SAYS.starting)
  const live = () => {
    const now = cam.view.state, rested = Date.now() - touched > IDLE_STOP
    if (m.isDown(states[id])) { if (now !== 'down') cam.view.stop('down') }
    else if (rested) { if (['live', 'idle', 'down', 'waiting'].includes(now)) cam.view.stop('paused') }
    else if (['idle', 'down', 'paused'].includes(now) && online && !document.hidden) cam.view.start()
  }
  const show = kind => {
    if (kind === 'live') { video.hidden = false; cam.tick = live; return }
    // The picture keeps its own painter, because this view can outlast a redraw of the page.
    const page = painters; painters = []
    const img = picture(id, m.nameOf(states[id]), true), own = painters; painters = page
    img.addEventListener('load', () => say('')); img.addEventListener('error', () => say('No picture right now. Trying again.'))
    still.append(img); cam.tick = () => { own.forEach(f => f()); if (m.isDown(states[id])) say(SAYS.down) }
  }
  if (cameraKinds.has(id)) show(cameraKinds.get(id))
  else conn.sendMessagePromise({ type: 'camera/capabilities', entity_id: id }).then(c => c.frontend_stream_types.includes('web_rtc') ? 'live' : 'still', () => 'still').then(kind => { cameraKinds.set(id, kind); show(kind); paint() })
  return cam
}
// A redraw puts the same video back, so it isn't restarted. One that stays off the page is ended.
function endCameras() {
  const end = (after, which) => setTimeout(() => { for (const [id, cam] of cameras) if (!cam.node.isConnected && cam.left && Date.now() - cam.left >= after && which(cam.view.state)) { cam.view.stop(); cameras.delete(id) } }, after + 100)
  for (const cam of cameras.values()) if (!cam.node.isConnected) cam.left ||= Date.now()
  end(3000, state => state !== 'live'); end(KEEP, () => true)
}
let hiding
document.addEventListener('visibilitychange', () => {
  clearTimeout(hiding)
  if (document.hidden) hiding = setTimeout(() => { for (const cam of cameras.values()) if (['starting', 'waiting', 'live', 'tap'].includes(cam.view.state)) cam.view.stop() }, KEEP)
  else { touched = Date.now(); if (reg) paint() }
})

function loadMotion() {
  const sensors = dash.buildMotion(states, reg)
  if (sensors.length) conn.sendMessagePromise(dash.motionRequest(sensors)).then(rows => { dash.readMotion(moved, rows); paint() }).catch(() => {})
}
const motionWords = r => r.on ? `${r.what} now` : `${r.what}, ${dash.ago(r.at)}`

function tempFact(t) {
  const value = el('dd'), damp = el('dd', { className: 'humid' }), box = el('div', {}, el('dt', { textContent: t.label }), value, damp)
  painters.push(() => {
    const r = states[t.id] && !t.damp ? readTemp(states[t.id], reg.unit) : null, h = t.humidity || t.damp ? readHumidity(states[t.humidity || t.id]) : null
    text(value, r ? showTemp(r) : t.damp ? '' : m.isDown(states[t.id]) ? 'Not responding' : 'No reading'); value.classList.toggle('quiet', !r)
    damp.hidden = h === null; if (h !== null) text(damp, `${showHumidity(h)} humidity`)
  })
  return box
}

// What the calendar borrows from this page.
const forCalendar = { el, btn: '', notice, flip: (name, on, press) => el('button', { className: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': name, onclick: press }, el('span')), conn: () => conn, auth: () => auth, states: () => states, reg: () => reg, viewOnly: () => viewOnly, onPaint: f => painters.push(f), build: () => build(), open: () => open('calendar') }
// What the notice of a new version borrows.
const forUpdates = { el, btn: '', open: () => open('settings') }

function dashPage() {
  const { fridge, solar } = kit, sensors = dash.buildMotion(states, reg), stations = kit.stations.filter(s => s.plug)
  const temps = dash.splitTemps(buildTemps(states, reg), fridge?.temps), { locks, doors } = dash.buildDoors(states, reg, fridge?.doors), panels = []
  const panel = (name, ...kids) => panels.push(el('section', { className: 'panel' }, el('h2', { textContent: name }), ...kids))

  if (todayHere(viewOnly)) panel('Today', todayCard(forCalendar))
  if (sensors.length) {
    const list = el('ul', { className: 'moves' }), rest = el('p', { className: 'when' })
    painters.push(() => {
      const now = dash.motionNow(sensors, moved, states), key = JSON.stringify(now.recent.map(r => [r.name, motionWords(r)]))
      if (list.dataset.key !== key) { list.dataset.key = key; list.replaceChildren(...now.recent.map(r => el('li', { className: r.on ? 'on' : '' }, el('strong', { textContent: r.name }), el('span', { textContent: motionWords(r) })))) }
      text(rest, [now.quiet.length && `${now.recent.length ? 'Nothing' : 'No motion'} in ${listed(now.quiet.map(r => r.name))}.`, now.silent.length && `Not responding: ${listed(now.silent.map(r => r.name))}.`].filter(Boolean).join(' '))
    })
    panel('Motion in the last 15 minutes', list, rest)
  }
  if (locks.length || doors.length) panel(locks.length ? 'Door lock' : 'Doors', locks.length ? el('ul', {}, ...locks.map(id => deviceRow(id))) : null, doors.length ? readings(doors) : null)
  if (stations.length || fridge) {
    const row = (name, plug, meter, flip) => {
      const note = el('span', { className: 'note' }), draw = el('span', { className: 'draw' })
      painters.push(() => { const s = states[plug], w = power.watts(states[meter]), known = ['on', 'off'].includes(s?.state); text(note, !known ? 'Not responding' : s.state === 'on' ? 'On' : 'Off'); text(draw, !known || w === null ? '' : watt(w)) })
      return el('li', { className: 'row' }, el('div', { className: 'who' }, el('span', { className: 'name', textContent: name }), note), draw, flip)
    }
    panel(!fridge ? 'Printers' : stations.length ? 'Printers and refrigerator' : 'Refrigerator', el('ul', {}, ...stations.map(s => row(stationName(s), s.plug.id, s.plug.power, plugSwitch(s))), fridge ? row('Refrigerator', fridge.plug, fridge.power, fridgeSwitch(fridge)) : null))
  }
  if (temps.out.length || temps.inside.length) panel('Temperature', ...[['Outdoor', temps.out], ['Indoor', temps.inside]].flatMap(([name, list]) => list.length ? [el('h3', { textContent: name }), el('dl', { className: 'heats' }, ...list.map(tempFact))] : []))
  let top = null
  if (solar) {
    const used = el('p', { className: 'hero' }), made = el('p', { className: 'hero' }), grid = el('p', { className: 'sum' })
    painters.push(() => {
      const n = sun.solarNow(solar, states)
      text(used, kw(n.home ?? n.used)); text(made, kw(n.made)); grid.hidden = n.net === null
      if (n.net !== null) text(grid, n.net < 0 ? `Sending ${kw(-n.net)} to the grid` : `Taking ${kw(n.net)} from the grid`)
    })
    top = el('section', { className: 'panel energy' }, el('div', {}, el('h2', { textContent: 'Home is using' }), used), el('div', {}, el('h2', { textContent: 'Solar is making' }), made), grid)
  }
  for (const card of cards) panels.push(...drawn(card, customHome(), customFailed('A card of your own')))
  const live = motionCameras()
  return [el('h1', { textContent: 'Dashboard' }), el('div', { className: 'version-line' }, el('span', { textContent: `Version ${running}` }), updateBadge(forUpdates)), ...top ? [top] : [], ...live ? [live] : [], ...panels.length ? [el('div', { className: 'rooms dash' }, ...panels)] : top || live ? [] : [el('p', { className: 'lead', textContent: 'Home Assistant has nothing to show here yet.' })]]
}

// Live video of each camera that saw motion in the last 10 minutes. A camera keeps its place while it is shown, so its video isn't disturbed.
function motionCameras() {
  if (!Object.keys(states).some(id => id.startsWith('camera.') && reg.entities.some(e => e.entity_id === id && reg.entities.some(o => o.device_id && o.device_id === e.device_id && o.entity_id.startsWith('event.'))))) return null
  const grid = el('div', { className: 'watching' }), none = el('p', { className: 'when', textContent: 'No camera has seen motion in the last 10 minutes.' }), shown = new Map()
  painters.push(() => {
    const now = dash.camerasNow(states, reg, moved), ids = new Set(now.map(c => c.id))
    for (const [id, cam] of shown) if (!ids.has(id)) { cam.node.remove(); shown.delete(id); endCameras() }
    for (const c of now) {
      if (!shown.has(c.id)) { const cam = cameraView(c.id); shown.set(c.id, cam); grid.append(cam.node) }
      text(shown.get(c.id).note, motionWords(c))
    }
    none.hidden = now.length > 0; grid.hidden = !now.length
  })
  return el('section', { className: 'panel' }, el('h2', { textContent: 'Cameras with motion in the last 10 minutes' }), none, grid)
}

function airPainter() {
  const temps = buildTemps(states, reg), box = $('air'), parts = new Map()
  return () => {
    const list = dash.airNow(temps, states, s => s && readTemp(s, reg.unit)), key = JSON.stringify(list)
    if (parts.key !== key) { parts.key = key; parts.clear(); box.replaceChildren(...list.map(t => { const v = el('dd'); parts.set(t.id, v); return el('div', {}, el('dt', { textContent: t.label }), v) })) }
    box.hidden = !list.length
    for (const [id, v] of parts) { const r = states[id] && readTemp(states[id], reg.unit); text(v, r ? `${r.value.toLocaleString(undefined, { maximumFractionDigits: 1 })}°` : 'No reading') }
  }
}

// What matches a search, from every room.
function found(rooms, wanted) {
  const match = (r, id) => r.name.toLowerCase().includes(wanted) || m.nameOf(states[id]).toLowerCase().includes(wanted)
  return rooms.map(r => {
    const pick = ids => ids.filter(i => match(r, i) && !(viewOnly && ppl.onlyActs(i))), controls = pick(r.controls), scenes = pick(r.scenes), read = pick(r.readings), more = pick(r.more)
    if (!(controls.length + scenes.length + read.length + more.length)) return null
    return el('section', { className: 'room' }, el('div', { className: 'head' }, el('h2', { textContent: r.name })), controls.length ? el('ul', {}, ...controls.map(id => deviceRow(id, '', '', m.withColors))) : null,
      scenes.length ? el('details', { open: true }, el('summary', { textContent: `Scenes (${scenes.length})` }), el('ul', {}, ...scenes.map(id => deviceRow(id, r.name)))) : null, read.length ? readings(read) : null, extra(more, 'More readings'))
  }).filter(Boolean)
}

function roomView(r, fridge) {
  const at = reg.devices.find(d => d.id === fridge?.device)?.area_id, cold = fridge && r.id && at === r.id ? fridgeCard(fridge) : null
  const lights = buildLights(states, reg).rooms.find(x => x.id === r.id), whole = lights?.group && lights.lights.length > 1 ? lights.group : null
  const bulbs = lights?.lights.filter(id => r.controls.includes(id)) || [], others = r.controls.filter(id => m.domainOf(id) !== 'light' && !(viewOnly && ppl.onlyActs(id)))
  const temps = (buildTemps(states, reg).rooms.find(x => x.id === r.id)?.items || []).filter(t => !fridge?.temps.includes(t.id)), sensors = dash.buildMotion(states, reg).filter(s => s.room === r.id)
  const shown = new Set([...temps.flatMap(t => [t.id, t.humidity]), ...sensors.map(s => s.id), ...cold ? [...fridge.temps, ...fridge.doors] : []]), left = r.readings.filter(id => !shown.has(id))
  const sum = el('span', { className: 'sum' }), off = el('button', { className: 'plain', textContent: 'Lights off', 'aria-label': `Turn off the lights in ${r.name}`, onclick: () => send(m.litLights(r, states), { domain: 'light' }, 'turn_off') })
  painters.push(() => { text(sum, m.roomSummary(r, states)); off.hidden = viewOnly || !m.litLights(r, states).length })
  const facts = el('dl', { className: 'heats' }, ...temps.map(t => tempFact({ ...t, label: temps.length > 1 ? t.name : 'Temperature' })))
  if (sensors.length) {
    const value = el('dd'); facts.append(el('div', {}, el('dt', { textContent: 'Motion in the last 15 minutes' }), value))
    painters.push(() => { const now = dash.motionNow(sensors, moved, states), one = now.recent[0]; text(value, one ? motionWords(one) : now.silent.length ? 'Not responding' : 'None'); value.classList.toggle('quiet', !one) })
  }
  const about = facts.children.length ? facts : null, side = r.cameras.length ? el('div', { className: 'side' }, ...r.cameras.map(id => { const cam = cameraView(id); text(cam.note, ''); return cam.node }), about) : null
  const kids = [
    side ? null : about,
    bulbs.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Lights' }), el('ul', {}, whole ? deviceRow(whole, '', 'Whole room', m.withColors) : null, ...bulbs.map(id => deviceRow(id, r.name, '', m.withColors)))) : null,
    others.length ? el('section', { className: 'panel' }, el('h2', { textContent: bulbs.length ? 'Other devices' : 'Devices' }), el('ul', {}, ...others.map(id => deviceRow(id, r.name)))) : null,
    cold,
    r.scenes.length && !viewOnly ? el('section', { className: 'panel' }, el('details', {}, el('summary', { textContent: `Scenes (${r.scenes.length})` }), el('ul', {}, ...r.scenes.map(id => deviceRow(id, r.name))))) : null,
    left.length || r.more.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Readings' }), left.length ? readings(left) : null, extra(r.more, 'More readings')) : null,
  ].filter(Boolean)
  return el('div', { className: 'one-room' }, el('div', { className: 'head' }, el('h2', { textContent: r.name }), sum, off), el('div', { className: `inside${side && kids.length ? '' : ' single'}` }, side, kids.length ? el('div', { className: 'gear' }, ...kids) : null))
}

const roomList = () => m.buildRooms(states, reg, new Set([...kit.stations.map(s => s.plug?.device), kit.fridge?.device].filter(Boolean)), settings.off)
function roomsPage() {
  const { fridge } = kit, rooms = roomList(), wanted = filter.trim().toLowerCase()
  const title = el('h1', { textContent: 'Rooms' })
  if (!rooms.length) return [title, el('p', { className: 'lead', textContent: 'Home Assistant has no devices to show yet. Add them there and they will appear here.' })]
  const search = el('input', { type: 'search', id: 'find', placeholder: 'Find a device or room', 'aria-label': 'Find a device or room', value: filter })
  search.addEventListener('input', () => { filter = search.value; const at = search.selectionStart; build(); $('find').focus(); $('find').setSelectionRange(at, at) })
  if (wanted) {
    const sections = found(rooms, wanted), cold = fridge && [fridge.name, 'refrigerator power', 'fridge'].some(n => n.toLowerCase().includes(wanted)) ? fridgeCard(fridge) : null
    return [title, search, ...cold ? [cold] : [], sections.length ? el('div', { className: 'rooms' }, ...sections) : cold ? '' : el('p', { className: 'lead', textContent: `Nothing is named “${filter.trim()}”.` })]
  }
  const floors = byFloor(rooms, reg), now = rooms.find(r => r.id === room) || floors[0].rooms[0]
  const pick = id => { room = id; recorder?.note('room', rooms.find(r => r.id === id).name); history.replaceState(null, '', `#rooms/${encodeURIComponent(id)}`); build(); $('room-list').querySelector('[aria-current]').focus({ preventScroll: true }) }
  const button = r => {
    const count = el('span', { className: 'count' }), b = el('button', { 'aria-current': r === now ? 'true' : null, onclick: () => pick(r.id) }, el('span', { textContent: r.name }), count)
    painters.push(() => { const n = m.litLights(r, states).length; text(count, n ? `${n} on` : ''); b.classList.toggle('lit', n > 0) })
    return b
  }
  const list = el('nav', { id: 'room-list', 'aria-label': 'Rooms' }, ...floors.map(f => el('div', { className: 'floor', role: 'group', 'aria-label': f.name || null }, f.name ? el('h2', { textContent: f.name }) : null, ...f.rooms.map(button))))
  return [el('div', { className: 'rooms-top' }, title, search), el('div', { className: 'by-room' }, list, roomView(now, fridge))]
}

const drawMap = () => mapPage({
  el, text, send, notice, ask, build: () => build(), paint: () => paint(), open: to => open(to), rooms: roomList, roomView: r => roomView(r, kit.fridge), leftCameras: endCameras,
  states: () => states, reg: () => reg, kit: () => kit, moved: () => moved, online: () => online, walk: () => settings.walk, swung: () => swung, doorRooms: () => settings.doors, admin: () => me?.is_admin === true, viewOnly: () => viewOnly, quiet: () => { $('notice').hidden = true },
  onPaint: f => painters.push(f), marked: () => painters.length, forget: from => { painters.length = from },
  map: () => homeMap, keep: map => { homeMap = map }, reload: loadMap, post: (act, body) => mapPost(auth, act, body), planPost: (act, body) => planPost(auth, act, body),
  note: name => recorder?.note('room', name), address: area => history.replaceState(null, '', area ? `#map/${encodeURIComponent(area)}` : '#map'),
})

const draw3d = () => house3dPage({
  el, say: text, look: 'original', top: 'rooms-top', title: el('h1', { textContent: '3D Map' }), send, notice, ask, build: () => build(), paint: () => paint(), open: to => open(to), rooms: roomList, roomView: r => roomView(r, kit.fridge), leftCameras: endCameras,
  states: () => states, reg: () => reg, kit: () => kit, map: () => homeMap, admin: () => me?.is_admin === true, viewOnly: () => viewOnly, onPaint: f => painters.push(f), marked: () => painters.length, forget: from => { painters.length = from },
  house: () => house3d, keep: h => { house3d = h }, reload: load3d, post: (act, body) => housePost(auth, act, body), note: name => recorder?.note('room', name), address: area => history.replaceState(null, '', area ? `#map3d/${encodeURIComponent(area)}` : '#map3d'),
})

// The color name beside the spool that was picked. It closes on a click elsewhere or Escape.
let colorFrom, colorTop = 0
function showColor(from, tray) {
  const box = $('color'), at = from.getBoundingClientRect(), chip = el('span', { className: 'chip' }); chip.style.background = tray.color
  box.replaceChildren(chip, el('div', {}, el('strong', { textContent: tray.colorName || m.plainColor(tray.color) }), el('span', { className: 'when', textContent: tray.colorName ? tray.name : `${tray.name}. This is only the closest plain color. The printer doesn’t report the maker’s name for this spool.` }), el('span', { className: 'when', textContent: `Color code ${tray.code}` })))
  colorFrom = from; colorTop = at.top
  box.showPopover({ source: from })
  box.style.left = `${Math.max(12, Math.min(at.left, innerWidth - box.offsetWidth - 12))}px`
  box.style.top = `${at.bottom + 6 + box.offsetHeight > innerHeight ? at.top - box.offsetHeight - 6 : at.bottom + 6}px`
}
// Only a scroll that moves the spool away from its box closes it.
addEventListener('scroll', () => { const box = $('color'); if (box.matches(':popover-open') && Math.abs(colorFrom.getBoundingClientRect().top - colorTop) > 4) box.hidePopover() }, { passive: true })

// The printer's picture. The lit one lies over the dark one and fades in with the light inside the printer.
function printerImage(printer) {
  const name = m.printerPicture(printer.model); if (!name) return null
  const side = state => el('img', { src: `/printers/${name}-${state}.webp`, alt: '', width: 900, height: 900, decoding: 'async' }), lit = side('on'), box = el('div', { className: 'machine-pic', role: 'img' }, side('off'), lit); lit.className = 'lit'
  painters.push(() => { const on = m.printerLit(printer, states); box.classList.toggle('on', on); box.setAttribute('aria-label', `${printer.model} with its light ${on ? 'on' : 'off'}`) })
  return box
}

function printerPanel(printer) {
  const job = el('div', { className: 'job' })
  const p = printer.parts, status = el('p', { className: 'status' }), task = el('p', { className: 'task' }), layers = el('div', { className: 'built' }), stack = el('div', { className: 'stack', 'aria-hidden': 'true' }, layers)
  const bar = el('progress', { max: 100, 'aria-label': `${printer.name} print progress` }), big = el('p', { className: 'percent' }), when = el('p', { className: 'when' }), layer = el('p', { className: 'when' }), heats = el('dl', { className: 'heats' }), trays = el('div', { className: 'units' })
  const act = (key, label, confirm) => el('button', { textContent: label, onclick: () => send(p[key], { domain: 'button', label, confirm }, 'press') })
  const pause = act('pause', 'Pause'), resume = act('resume', 'Resume'), stop = act('stop', 'Stop print', `Stop the print on ${printer.name}? It can't be resumed.`); stop.classList.add('danger')
  const none = el('p', { className: 'when', textContent: 'Home Assistant has no pause or stop control for this printer. Some printer firmware blocks it.' })
  let shownSpools = ''
  const speed = p.speed ? controlSet(p.speed) : null, speedRow = speed && el('label', { className: 'speed' }, el('span', { textContent: 'Print speed' }), speed.box)
  painters.push(() => {
    const v = m.printerView(printer, states)
    text(status, v.stage ? `${v.status}: ${v.stage}` : v.status); status.className = `status ${v.raw === 'failed' ? 'bad' : v.active ? 'busy' : ''}`
    text(task, v.task); task.hidden = !v.task
    const pct = v.progress ?? 0; stack.classList.toggle('busy', v.active); layers.style.height = `${pct}%`; bar.value = pct; stack.hidden = bar.hidden = big.hidden = v.progress === null; job.classList.toggle('bare', v.progress === null); text(big, `${Math.round(pct)}%`)
    text(when, v.left ? `${m.duration(v.left)} left, done about ${m.clock(v.done)}` : ''); when.hidden = !v.left
    text(layer, v.layers ? `Layer ${v.layer ?? 0} of ${v.layers}` : ''); layer.hidden = !v.layers || !v.online
    pause.hidden = viewOnly || !v.canPause; resume.hidden = viewOnly || !v.canResume; stop.hidden = viewOnly || !v.canStop; none.hidden = viewOnly || !v.noControls
    if (speed) { speed.paint(); speedRow.hidden = !v.active }
    heats.replaceChildren(...(v.online ? v.heats : []).map(h => el('div', {}, el('dt', { textContent: h.label }), el('dd', { textContent: `${h.now}°` }), h.goal ? el('dd', { className: 'goal', textContent: Math.abs(h.now - h.goal) <= 3 ? 'at target' : `target ${h.goal}°` }) : null)), ...m.printerFacts(printer, states).map(f => el('div', { className: 'fact' }, el('dt', { textContent: f.label }), el('dd', { textContent: f.value }))))
    // Rebuilt only when a spool changes, so an open color name or keyboard focus is not lost.
    const spools = JSON.stringify(v.trays)
    if (spools === shownSpools) return
    shownSpools = spools
    trays.replaceChildren(...printer.units.map(u => el('section', {}, el('h3', { textContent: u.name }), el('ul', { className: 'trays' }, ...v.trays.filter(t => u.trays.includes(t.id)).map(t => {
      const chip = el('span', { className: 'chip' }), named = !!t.color; if (t.color) chip.style.background = t.color; else chip.classList.add('blank')
      return el('li', { className: t.active ? 'active' : '' }, named ? el('button', { className: 'swatch', 'aria-label': `Color of ${t.name}`, 'aria-haspopup': 'dialog', onclick: e => showColor(e.currentTarget, t) }, chip) : chip, el('span', {}, t.name), el('span', { className: 'when', textContent: [t.active && 'in use', t.left && `${t.left}% left`].filter(Boolean).join(', ') }))
    })))))
  })
  const view = printer.camera ? picture(printer.camera, `Camera view of ${printer.name}`, true) : p.picture ? picture(p.picture, `Picture of the model on ${printer.name}`) : null
  job.append(...[stack, el('div', { className: 'facts' }, status, big, bar, task, when, layer, el('div', { className: 'controls' }, pause, resume, stop), none, speedRow), view].filter(Boolean))
  return el('section', { className: 'printer' }, el('div', { className: 'head' }, el('h2', { textContent: printer.name }), printer.model && !printer.name.includes(printer.model) ? el('span', { className: 'sum', textContent: printer.model }) : null),
    el('div', { className: 'machine' }, printerImage(printer), heats), job, trays, printer.lights.length ? el('ul', {}, ...printer.lights.map(id => deviceRow(id, printer.name))) : null, extra(printer.more, 'More readings'))
}

const listed = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
const watt = w => `${w < 10 ? w.toFixed(1) : Math.round(w).toLocaleString()} W`
const energy = v => v === null ? 'No reading' : v > 0 && v < 0.1 ? `${Math.max(1, Math.round(v * 1000))} Wh` : `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)} kWh`

const stationName = s => `${listed(s.printers.map(p => p.model || p.name))}`
// Turning a printer's power off always asks, and says so when a print would end.
function plugSwitch({ plug, printers }) {
  const who = stationName({ printers })
  const flip = el('button', { className: 'switch', role: 'switch', 'aria-label': `Power to ${who}`, onclick: () => {
    if (states[plug.id].state !== 'on') return send(plug.id, { domain: 'switch' }, 'turn_on')
    const busy = printers.filter(p => m.printerView(p, states).active).map(p => p.model || p.name)
    send(plug.id, { domain: 'switch', label: 'Turn off', confirm: `${busy.length ? `${listed(busy)} ${busy.length > 1 ? 'are' : 'is'} in the middle of a print, and this would end it. ` : ''}Turn off power to ${who}?` }, 'turn_off')
  } }, el('span'))
  painters.push(() => { const s = states[plug.id]; flip.hidden = m.isDown(s) || viewOnly; flip.setAttribute('aria-checked', String(s?.state === 'on')) })
  return flip
}

// A printer plug: its switch and live draw, and a part that opens with on and off times and energy use.
function plugPanel({ plug, printers }) {
  const who = stationName({ printers }), draw = el('span', { className: 'percent' }), note = el('span', { className: 'when' }), body = el('div', { className: 'more' }), key = `more-${plug.id}`
  const flip = plugSwitch({ plug, printers })
  const toggle = el('button', { className: 'opener', 'aria-controls': key, onclick: () => { if (!opened.delete(plug.id)) opened.add(plug.id); show() } }, el('strong', { textContent: `${who} power` }), draw, note)
  body.id = key
  const show = () => { const on = opened.has(plug.id); toggle.setAttribute('aria-expanded', String(on)); body.hidden = !on; if (on && !body.firstChild) body.append(...plugDetails(plug)); if (!on) body.replaceChildren() }
  painters.push(() => {
    const s = states[plug.id], down = m.isDown(s), w = power.watts(states[plug.power])
    text(draw, down || w === null ? '' : watt(w)); text(note, down ? 'Not responding' : s.state === 'on' ? 'On' : 'Off')
  })
  show()
  return el('section', { className: 'printer plug' }, el('div', { className: 'head' }, toggle, flip), body)
}

const dated = (t, more) => day(t, { month: 'short', day: 'numeric', ...more })
const periodName = p => {
  if (p.by === 'hour') { const hour = t => new Date(t).toLocaleTimeString([], { hour: 'numeric' }); return `${dated(p.start, { weekday: 'short' })}, ${hour(p.start)} to ${hour(p.end)}` }
  if (p.by === 'day') return day(p.start, { weekday: 'long', month: 'long', day: 'numeric', ...(new Date(p.start).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
  return p.by === 'year' ? String(new Date(p.start).getFullYear()) : p.by === 'month' ? day(p.start, { month: 'long', year: 'numeric' }) : p.end - p.start < 90000000 ? dated(p.start) : `${dated(p.start)} to ${dated(p.end - 1)}`
}

// Energy for any date: a period to total, a breakdown, and bars that open. The Bambu and Solar tabs share it.
// `from` has: id, load(span, by, now), verb, show, tone, long, changed(period).
function energyExplorer(from) {
  // What is being looked at outlives a redraw of the page. It starts at today, hour by hour.
  if (!looks.has(from.id)) looks.set(from.id, { date: Date.now(), range: 'day', by: 'hour', today: true })
  let look = looks.get(from.id)
  const chosen = () => per.period(per.shownRange(look), look.date)
  const title = el('h3'), total = el('p', { className: 'percent' }), about = el('p', { className: 'when' }), plot = el('div', { className: `plot ${from.tone}` }), note = el('p', { className: 'when' }), list = el('dl', { className: 'readings' }), ranges = el('div'), parts = el('div'), numbers = el('details', { ontoggle: () => listAll() }, el('summary', { textContent: 'Show the numbers' }), list)
  const back = el('button', { textContent: '‹', onclick: () => go(per.step(look, true)) }), next = el('button', { textContent: '›', onclick: () => go(per.step(look, false)) })
  const date = el('input', { type: 'date', onchange: () => { if (date.value) { const [y, mo, d] = date.value.split('-').map(Number); go({ date: +new Date(y, mo - 1, d), range: 'day', by: 'hour' }) } } })
  const field = (name, box) => el('div', { className: 'field' }, el('span', { textContent: name, 'aria-hidden': 'true' }), box)
  let drawn = null, turn = 0, wide = 0, at = Date.now(), rows = []
  const listAll = () => { if (numbers.open) list.replaceChildren(...rows.map(x => el('div', {}, el('dt', { textContent: x.name }), el('dd', { textContent: from.show(x.v) })))) }
  const render = () => { if (drawn && plot.clientWidth) { wide = plot.clientWidth; drawChart(plot, { ...drawn, width: wide }) } }
  const load = async () => {
    const mine = ++turn, by = look.by, now = new Date(), span = chosen(), widened = span.by !== look.range; plot.classList.add('busy')
    try {
      const { bars, first } = await from.load(span, by, now)
      if (mine !== turn || !plot.isConnected) return
      const running = span.end > +now, sum = first === null ? null : bars.reduce((s, b) => s + (b.v || 0), 0), hour = t => new Date(t).toLocaleTimeString([], { hour: 'numeric' }), fine = bars.length > 100
      text(total, from.show(sum)); text(about, first === null ? '' : `${from.verb} ${running ? span.by === 'day' ? 'so far today' : `so far this ${span.by}` : 'in total'}, shown ${{ hour: 'hourly', day: 'daily', week: 'weekly', month: 'monthly' }[by]}.${by === 'hour' ? '' : ` Select a ${fine ? 'point' : 'bar'} to look inside that ${by}.`}`)
      const points = bars.map(b => ({ t: fine ? (b.start + b.end) / 2 : b.start, v: b.v, name: periodName(b), span: b, chosen: widened && look.date >= b.start && look.date < b.end })), long = span.end - span.start > 864000000
      drawn = { kind: fine ? 'line' : 'bars', points: fine ? points.filter(x => x.v !== null && x.span.end <= +now) : points, from: span.start, to: span.end, unit: 'kWh', show: from.show, label: `Energy ${from.verb.toLowerCase()} by ${by}`, pick: by === 'hour' ? null : x => go(per.pickPart(look, x.span)),
        tick: t => by === 'month' ? day(t, { month: 'short' }) : by === 'week' ? dated(t) : by === 'day' ? long ? day(t, { day: 'numeric' }) : day(t, { weekday: 'short' }) : !fine ? hour(t) : long ? dated(t) : `${day(t, { weekday: 'short' })} ${hour(t)}` }
      text(note, first === null ? 'Nothing has been recorded for this time.' : first > bars[0].end && first - span.start > 86400000 ? `Recording started ${dated(first)}, so there is nothing before that.` : '')
      rows = points.filter(x => x.v !== null).reverse(); listAll()
      render()
    } catch { if (mine === turn && plot.isConnected) text(note, 'The energy history could not be loaded. It will be tried again in a few minutes.') }
    if (mine === turn) plot.classList.remove('busy')
  }
  // While today is picked, the date follows the clock past midnight.
  function go(to) { look = { ...to, today: new Date(to.date).toDateString() === new Date().toDateString() }; looks.set(from.id, look); refresh() }
  function refresh() {
    if (look.today) look.date = Date.now()
    const p = chosen(), d = new Date(look.date), iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, keep = document.activeElement?.textContent, row = [ranges, parts].find(x => x.contains(document.activeElement))
    ranges.replaceChildren(choices('Period to total', per.RANGES, p.by, id => go(per.setRange(look, id, from.long))))
    parts.replaceChildren(choices('Break down', per.PARTS, look.by, by => go(per.setPart(look, by, from.long))))
    if (row) [...row.querySelectorAll('button')].find(b => b.textContent === keep)?.focus()
    date.max = iso(new Date()); date.value = iso(d)
    back.setAttribute('aria-label', `Previous ${p.by}`); next.setAttribute('aria-label', `Next ${p.by}`); next.disabled = p.end > Date.now()
    text(title, periodName(p))
    load(); from.changed?.(p)
  }
  setTimeout(refresh)
  painters.push(() => { if (plot.isConnected && online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); if (look.today) refresh(); else load() } })
  const watch = new ResizeObserver(() => { if (plot.isConnected) { if (plot.clientWidth !== wide) render() } else watch.disconnect() }); setTimeout(() => watch.observe(plot))
  return { chosen, nodes: [el('label', { className: 'field' }, el('span', { textContent: 'Date' }), date), field('Period', ranges), field('Show', parts), el('div', { className: 'period' }, back, title, next), total, about, plot, note, numbers] }
}
const askAll = async asks => Object.fromEntries(await Promise.all(Object.entries(asks).map(async ([k, q]) => [k, await conn.sendMessagePromise(q)])))

function plugDetails(plug) {
  const sum = el('p', { className: 'when' }), times = el('ul', { className: 'times' }), kept = el('p', { className: 'when' })
  let at = Date.now(), was = states[plug.id]?.state, all = null
  const showTimes = p => {
    if (!all) return
    const stamp = t => `${dated(t, { weekday: 'short' })}, ${new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`, length = s => m.duration(Math.max(1, Math.round((s.end - s.start) / 60000)))
    const shown = all.filter(s => s.start < p.end && s.end > p.start), on = Math.round(power.onTime(shown, p.start, p.end) / 60000)
    text(sum, !shown.length ? 'No on or off times are kept for this period.' : on ? `On for ${m.duration(on)} in this period.` : 'Not on in this period.')
    times.replaceChildren(...shown.map(s => el('li', { className: s.state }, el('strong', { textContent: { on: 'On', off: 'Off' }[s.state] || 'No signal' }), el('span', { textContent: `${s.open ? 'Before ' : ''}${stamp(s.start)} to ${s.now ? 'now' : day(s.start) === day(s.end) ? stamp(s.end).split(', ').at(-1) : stamp(s.end)}` }), el('span', { className: 'long', textContent: `${s.open ? 'at least ' : ''}${length(s)}` }))))
  }
  const loadTimes = async () => {
    try {
      const now = new Date(), rows = (await conn.sendMessagePromise(power.switchRequest(plug.id, now)))[plug.id]
      if (!times.isConnected) return
      all = power.stretches(rows, now); showTimes(period())
      text(kept, `Home Assistant keeps on and off times for about ${power.KEPT_DAYS} days. Energy totals stay.`)
    } catch { if (times.isConnected) text(sum, 'The on and off times could not be loaded. They will be tried again in a few minutes.') }
  }
  const use = plug.energy ? energyExplorer({ id: plug.id, verb: 'Used', show: energy, tone: 'use', changed: showTimes, load: async (span, by, now) => power.useBars(by, plug.energy, span, await askAll(power.useRequests(plug.energy, span, now))) }) : null
  const period = () => use ? use.chosen() : { start: 0, end: Date.now() }
  setTimeout(loadTimes)
  painters.push(() => {
    if (!times.isConnected || !online || document.hidden) return
    if (states[plug.id]?.state !== was) { was = states[plug.id]?.state; setTimeout(loadTimes, 2000) }
    if (Date.now() - at > 300000) { at = Date.now(); loadTimes() }
  })
  return [...(use ? use.nodes : []), el('h3', { textContent: 'On and off times' }), sum, times, kept]
}

function totalPanel(stations) {
  if (!stations.some(s => s.plug?.power)) return null
  const big = el('p', { className: 'hero' }), parts = el('p', { className: 'when' })
  painters.push(() => {
    const n = power.drawNow(stations, states)
    text(big, n.total === null ? 'No reading' : watt(n.total)); text(parts, n.each.map(x => `${listed(x.station.printers.map(p => p.model || p.name))}: ${x.w === null ? 'not responding' : watt(x.w)}`).join('. '))
  })
  return el('section', { className: 'panel' }, el('h2', { textContent: 'Bambu power now' }), big, parts)
}

function printersPage() {
  const { stations } = kit
  return [el('h1', { textContent: 'Bambu' }), ...(stations.length ? [totalPanel(stations), el('div', { className: 'printers' }, ...stations.map(s => el('div', { className: 'station' }, s.plug ? plugPanel(s) : null, ...s.printers.map(printerPanel))))] : [el('p', { className: 'lead', textContent: 'No Bambu Lab printers found in Home Assistant. Once one is set up there, it appears here.' })])].filter(Boolean)
}

// One button per choice, like tabs, for a floor or a time range.
const choices = (label, list, now, pick) => el('div', { className: 'seg', role: 'group', 'aria-label': label }, ...list.map(([id, name]) => el('button', { textContent: name, 'aria-pressed': String(id === now), onclick: () => pick(id) })))

function lightsPage() {
  const { floors, rooms, unplaced } = buildLights(states, reg)
  if (!floors.some(f => f.id === floor)) floor = ''
  const shown = rooms.filter(r => !floor || r.floor === floor), all = shown.flatMap(r => r.lights), lit = ids => ids.filter(id => states[id]?.state === 'on'), where = floor ? floors.find(f => f.id === floor).name : 'whole house'
  if (!rooms.length) return [el('h1', { textContent: 'Lights' }), el('p', { className: 'lead', textContent: 'Home Assistant has no lights yet. Add one there and it will appear here.' })]
  const sum = el('span', { className: 'sum' }), off = el('button', { textContent: 'Turn all off', onclick: () => { const on = lit(all); send(on, { domain: 'light', label: 'Turn off', confirm: `Turn off ${on.length === 1 ? '1 light' : `${on.length} lights`} (${where})?` }, 'turn_off') } })
  painters.push(() => { const n = lit(all).length; text(sum, n ? `${n} of ${all.length} on` : `All ${all.length} off`); off.hidden = !n || viewOnly })
  const cards = shown.map(room => {
    const count = el('span', { className: 'sum' }), several = room.lights.length > 1
    const flip = several && !viewOnly ? el('button', { className: 'switch', role: 'switch', 'aria-label': `All lights in ${room.name}`, onclick: () => { const on = lit(room.lights); send(on.length ? on : room.lights.filter(id => !m.isDown(states[id])), { domain: 'light' }, on.length ? 'turn_off' : 'turn_on') } }, el('span')) : null
    const whole = room.group && several ? controlSet(room.group, s => m.controlsFor(s).filter(c => c.kind === 'range').map(c => ({ ...c, label: 'Whole room' }))) : null
    const box = el('section', { className: 'room' }, el('div', { className: 'head' }, el('h2', { textContent: room.name }), count, flip), whole?.box, el('ul', {}, ...room.lights.map(id => deviceRow(id, room.name, /^Light \d+$/.test(labelInBed(id)) ? 'Under-bed light' : ''))))
    painters.push(() => { const n = lit(room.lights).length; text(count, several ? n ? `${n} of ${room.lights.length} on` : 'Off' : ''); flip?.setAttribute('aria-checked', String(n > 0)); box.classList.toggle('lit', n > 0); whole?.paint() })
    return box
  })
  const named = unplaced.filter(r => r.id).map(r => r.name)
  return [el('h1', { textContent: 'Lights' }), el('div', { className: 'tools' }, floors.length ? choices('Floor', [['', 'Whole House'], ...floors.map(f => [f.id, f.name])], floor, id => { floor = id; build() }) : null, sum, off), el('div', { className: 'rooms' }, ...cards),
    floors.length && named.length ? el('p', { className: 'when', textContent: `Only under Whole House, because Home Assistant has no floor for ${named.length === 1 ? 'it' : 'them'}: ${named.join(', ')}. Set one there under Settings, Areas.` }) : null].filter(Boolean)
}
const labelInBed = id => { const e = reg.entities.find(x => x.entity_id === id); return e?.platform === 'sleepiq' ? (e.original_name || '').replace(/^.* (?=Light \d+$)/, '') : '' }

const kw = v => v === null ? 'No reading' : Math.abs(v) < 1 ? `${Math.round(v * 1000).toLocaleString()} W` : `${v.toFixed(2)} kW`
const kwh = v => v === null ? 'No reading' : v >= 1000 ? `${(v / 1000).toFixed(1)} MWh` : `${v.toFixed(v < 100 ? 1 : 0)} kWh`
const day = (t, more) => new Date(t).toLocaleDateString([], more)

// A bar cut into shares of one whole.
function split(parts) {
  const bar = el('div', { className: 'split', role: 'img' }), key = el('ul', { className: 'key' })
  const blocks = parts.map(p => { const block = el('span', { className: p.tone }), value = el('strong'), name = el('span', { textContent: p.name }), item = el('li', {}, el('i', { className: p.tone }), value, name); bar.append(block); key.append(item); return { block, value, item, name } })
  return { nodes: [bar, key], paint: (values, show) => { blocks.forEach((b, i) => { const v = values[i]; b.block.hidden = b.item.hidden = !(v > 0); b.block.style.flexGrow = String(v || 0); text(b.value, show(v)) }); bar.setAttribute('aria-label', parts.map((p, i) => values[i] > 0 ? `${p.name} ${show(values[i])}` : '').filter(Boolean).join(', ')) } }
}

function solarPage() {
  const { solar } = kit
  if (!solar) return [el('h1', { textContent: 'Solar' }), el('p', { className: 'lead', textContent: 'No Enphase solar panels found in Home Assistant. Once they are set up there, they appear here.' })]
  const big = el('p', { className: 'hero' }), who = el('p', { className: 'when' }), flowTitle = el('h2'), out = split([{ name: 'used at home', tone: 'home' }, { name: 'sent to the grid', tone: 'grid' }]), into = split([{ name: 'from your panels', tone: 'sun' }, { name: 'from the grid', tone: 'grid' }])
  const outBox = el('div', {}, ...out.nodes), inBox = el('div', {}, ...into.nodes), flow = el('div', { className: 'flow' }, flowTitle, outBox, inBox)
  painters.push(() => {
    const n = sun.solarNow(solar, states)
    text(big, kw(n.made)); text(who, n.reporting === n.count ? `All ${n.count} inverters added together` : `${n.reporting} of ${n.count} inverters are answering`)
    flow.hidden = n.home === null
    if (n.home !== null) { const sending = n.net < 0; text(flowTitle, sending ? 'Where your solar power is going' : 'Where your home’s power comes from'); outBox.hidden = !sending; inBox.hidden = sending; out.paint([n.home, -n.net], kw); into.paint([n.made, n.net], kw) }
  })
  const title = el('h2'), about = el('p', { className: 'when' }), plot = el('div', { className: 'plot' }), note = el('p', { className: 'when' }), numbers = el('details', {}, el('summary', { textContent: 'Show the numbers' })), list = el('dl', { className: 'readings' })
  numbers.append(list)
  const alive = () => plot.isConnected
  let drawn = null, turn = 0
  const render = () => { if (drawn && plot.clientWidth) drawChart(plot, { ...drawn, width: plot.clientWidth }) }
  const load = async () => {
    const mine = ++turn, chosen = sun.RECENT.find(r => r.id === recent); plot.classList.add('busy')
    try {
      const now = new Date(), fine = await conn.sendMessagePromise(sun.recentRequest(chosen.hours, solar.inverters, now))
      if (mine !== turn || !alive()) return
      const points = sun.powerLine(fine, sun.solarNow(solar, states).made, now), top = points.reduce((a, b) => b.v > a.v ? b : a, { v: 0, t: +now }), from = now - chosen.hours * 3600000
      text(title, `Power over the last ${chosen.name}`.replace('last 1 hour', 'last hour')); text(about, points.length ? `${kwh(sun.lineEnergy(points))} made.${top.v > 0 ? ` Highest: ${kw(top.v)} at ${m.clock(new Date(top.t))}.` : ''}` : 'No history has been recorded for this time.')
      drawn = { kind: 'line', points, from, to: +now, unit: 'kW', show: kw, when: t => m.clock(new Date(t)), tick: t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), label: `Solar power, ${chosen.name}` }
      note.textContent = points.length && points[0].t - from > 900000 ? `Recording started ${m.clock(new Date(points[0].t))}.` : ''
      list.replaceChildren(...drawn.points.filter(p => p.v !== null).map(p => el('div', {}, el('dt', { textContent: drawn.when(p.t) }), el('dd', { textContent: drawn.show(p.v) }))))
      render()
    } catch { if (mine === turn && alive()) note.textContent = 'The history could not be loaded. It will be tried again in a few minutes.' }
    if (mine === turn) plot.classList.remove('busy')
  }
  const picker = el('div'), pickers = () => picker.replaceChildren(choices('Time range', sun.RECENT.map(r => [r.id, r.name]), recent, id => { recent = id; pickers(); picker.querySelector('[aria-pressed=true]').focus(); load() }))
  pickers(); load()
  let at = Date.now()
  painters.push(() => { if (online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); load() } })
  const watch = new ResizeObserver(() => { if (alive()) render(); else watch.disconnect() }); watch.observe(plot)

  const made = energyExplorer({ id: 'solar', verb: 'Made', show: v => v >= 1000 && v < 100000 ? `${Math.round(v).toLocaleString()} kWh` : kwh(v), tone: 'sunny', long: true, load: async (span, by, now) => sun.energyBars(by, span, await askAll(sun.energyRequests(span, solar.inverters, now))) })

  // The Envoy's own meters: three live figures, then lifetime totals drawn to one scale.
  const figure = label => { const v = el('dd'), box = el('div', {}, el('dt', { textContent: label }), v); return { box, set: value => { box.hidden = value === null; if (value !== null) text(v, value) } } }
  const f = { made: figure('Solar meter'), used: figure('Home use'), grid: figure('Grid'), today: figure('Made today'), week: figure('Made in 7 days') }
  const life = [['lifeMade', 'Made by solar', 'sun'], ['lifeUsed', 'Used at home', 'home'], ['lifeOut', 'Sent to the grid', 'grid'], ['lifeIn', 'Taken from the grid', 'grid']].map(([key, label, tone]) => { const fill = el('i', { className: tone }), v = el('strong'); return { key, fill, v, row: el('li', {}, el('span', { textContent: label }), v, el('div', { className: 'track' }, fill)) } })
  const warn = el('p', { className: 'hint' }), lifeBox = el('div', {}, el('h3', { textContent: 'Since it was installed' }), el('ul', { className: 'life' }, ...life.map(l => l.row)))
  painters.push(() => {
    const n = sun.solarNow(solar, states), most = Math.max(...life.map(l => n[l.key] || 0), 0)
    f.made.set(n.reported === null ? null : kw(n.reported)); f.used.set(n.used === null ? null : kw(n.used)); f.grid.set(n.net === null ? null : n.net < 0 ? `${kw(-n.net)} out` : `${kw(n.net)} in`); f.today.set(n.today === null ? null : kwh(n.today)); f.week.set(n.week === null ? null : kwh(n.week))
    for (const l of life) { const v = n[l.key]; l.row.hidden = v === null; text(l.v, kwh(v)); l.fill.style.width = `${most ? Math.max(0, v || 0) / most * 100 : 0}%` }
    lifeBox.hidden = !most
    warn.hidden = n.low === null; if (n.low !== null) text(warn, `The Envoy’s solar meter is reading ${Math.round(n.low * 100)}% of what the inverters add up to. Its home use figure and lifetime solar total depend on that meter, so they are probably too low. The top of this page uses the inverters instead.`)
  })
  return [el('h1', { textContent: 'Solar' }), el('section', { className: 'panel now' }, el('div', {}, el('h2', { textContent: 'Making now' }), big, who), flow), el('section', { className: 'panel' }, el('h2', { textContent: 'Energy made' }), ...made.nodes),
    el('section', { className: 'panel' }, picker, title, about, plot, note, numbers),
    Object.keys(solar.envoy).length ? el('section', { className: 'panel' }, el('h2', { textContent: 'What the Envoy reports' }), el('dl', { className: 'heats' }, ...Object.values(f).map(x => x.box)), warn, lifeBox) : null].filter(Boolean)
}

const SVG = 'http://www.w3.org/2000/svg'
// The bed from the side. The head and foot sections tilt with their positions.
function bedPicture() {
  const svg = document.createElementNS(SVG, 'svg'), line = document.createElementNS(SVG, 'polyline'), base = document.createElementNS(SVG, 'path')
  svg.setAttribute('viewBox', '0 0 300 116'); svg.setAttribute('class', 'bed'); svg.setAttribute('role', 'img'); base.setAttribute('d', 'M20 106H280'); svg.append(base, line)
  return { svg, set: (head, foot) => {
    const a = head / 100 * 60 * Math.PI / 180, b = foot / 100 * 35 * Math.PI / 180, hip = [120, 90], knee = [190, 90]
    // Raising the foot lifts the knees first and keeps the lower legs level, as the bed does.
    const kneeUp = [hip[0] + 70 * Math.cos(b), hip[1] - 70 * Math.sin(b)]
    line.setAttribute('points', [[hip[0] - 96 * Math.cos(a), hip[1] - 96 * Math.sin(a)], hip, foot ? kneeUp : knee, [(foot ? kneeUp : knee)[0] + 86, (foot ? kneeUp : knee)[1]]].map(p => p.map(n => n.toFixed(1)).join()).join(' '))
    svg.setAttribute('aria-label', `Head ${head}, foot ${foot}, out of 100`)
  } }
}

const level = label => s => m.isDown(s) || !Number.isFinite(Number(s.state)) ? [] : [{ kind: 'range', label, domain: 'number', service: 'set_value', field: 'value', value: Number(s.state), min: s.attributes.min, max: s.attributes.max, step: s.attributes.step || 1, unit: '' }]
const read = id => { const s = states[id]; return m.isDown(s) || ['unknown', ''].includes(s.state) ? null : s.state }

const fact = (label, value) => value === null ? null : el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: value }))
// One night's sleep. `get` gives a reading by name, or null.
function nightBox(person, label) {
  const p = person.parts, slept = el('p', { className: 'hero' }), hours = el('p', { className: 'when' }), rest = split([{ name: 'restful', tone: 'home' }, { name: 'restless', tone: 'sun' }]), restBox = el('div', {}, ...rest.nodes), night = el('div', { className: 'night' }, label ? el('h3', { textContent: label }) : null, slept, hours, restBox), facts = el('dl', { className: 'heats' })
  return { nodes: [night, facts], night, paint: (get, extra = []) => {
    const num = k => { const v = get(k); return v === null || !Number.isFinite(Number(v)) ? null : Number(v) }, minutes = k => num(k) === null ? null : m.minutesLeft({ ...states[p[k]], state: String(num(k)) }), with1 = (k, unit) => num(k) === null ? null : `${Math.round(num(k))}${unit}`
    const length = minutes('slept'), good = minutes('restful'), bad = minutes('restless'), from = get('bedtime'), to = get('wake')
    night.hidden = length === null; if (length !== null) text(slept, m.duration(length))
    text(hours, from && to ? `${m.clock(new Date(from))} to ${m.clock(new Date(to))}` : ''); restBox.hidden = good === null || bad === null; if (!restBox.hidden) rest.paint([good, bad], m.duration)
    facts.replaceChildren(...[...extra, fact('Sleep score', with1('score', '')), fact('Heart rate', with1('heart', ' bpm')), fact('Breaths a minute', with1('breaths', '')), fact('Heart rate variability', with1('variability', ' ms')), fact('To fall asleep', minutes('falling') === null ? null : m.duration(minutes('falling'))), fact('Out of bed', minutes('out') === null ? null : m.duration(minutes('out')))].filter(Boolean))
  } }
}

function sleeper(person) {
  const p = person.parts, here = el('span', { className: 'sum' }), setting = el('p', { className: 'percent' }), firm = p.firmness ? controlSet(p.firmness, level('Firmness')) : null, last = nightBox(person, 'Last sleep')
  let seen = ''
  painters.push(() => {
    const now = Object.values(p).map(id => states[id]?.state).join('|')
    firm?.paint()
    if (now === seen) return
    seen = now
    const at = read(p.inBed), number = read(p.number)
    text(here, at === null ? '' : at === 'on' ? 'In bed' : 'Not in bed'); text(setting, number ?? ''); last.paint(k => read(p[k]))
  })
  return el('section', { className: 'panel' }, el('div', { className: 'head' }, el('h2', { textContent: person.name }), here), el('div', { className: 'setting' }, el('span', { className: 'when', textContent: 'Sleep Number' }), setting), firm?.box,
    el('ul', {}, ...[p.favorite && deviceRow(p.favorite, '', 'Favorite'), p.air && deviceRow(p.air, '', 'Responsive Air')].filter(Boolean)), ...last.nodes)
}

// Previous nights, by sleeper: one day in full, or each night of the 7 or 30 days that end on a date.
const NIGHTS = { day: 1, week: 7, month: 30 }
const shift = (t, days) => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + days) }
function bedHistory(bed) {
  const today = () => shift(Date.now(), 0)
  // `date` is the picked day and `end` the last night of the week or month. `end` follows the clock while it is today.
  if (!pastNight.date) pastNight = { by: 'week', date: today(), end: today(), today: true }
  const title = el('h2'), about = el('p', { className: 'when' }), note = el('p', { className: 'when' }), views = el('div'), date = el('input', { type: 'date', onchange: () => { if (date.value) { const [y, mo, d] = date.value.split('-').map(Number); pick(+new Date(y, mo - 1, d)) } } })
  const move = way => { const n = NIGHTS[pastNight.by]; if (n === 1) pick(shift(pastNight.date, way)); else { const end = Math.min(today(), shift(pastNight.end, way * n)); go({ end, date: end }) } }
  const back = el('button', { textContent: '‹', onclick: () => move(-1) }), next = el('button', { textContent: '›', onclick: () => move(1) })
  const cards = bed.people.map(person => {
    const box = nightBox(person), none = el('p', { className: 'when' }), score = el('div', { className: 'plot use' }), rest = el('div', { className: 'plot rest' }), mean = el('p', { className: 'when' }), rows = el('tbody')
    const one = el('div', {}, ...box.nodes), many = el('div', {}, el('h3', { textContent: 'Sleep score' }), mean, score, el('h3', { textContent: 'Restful and restless sleep' }), el('ul', { className: 'key' }, ...[['home', 'restful'], ['sun', 'restless']].map(([tone, name]) => el('li', {}, el('i', { className: tone }), el('span', { textContent: name })))), rest,
      el('table', { className: 'nights' }, el('caption', { textContent: 'Each night' }), el('thead', {}, el('tr', {}, ...['Day', 'Score', 'Restful', 'Restless'].map(h => el('th', { scope: 'col', textContent: h })))), rows))
    return { person, box, none, score, rest, mean, rows, one, many, charts: [], node: el('section', { className: 'panel' }, el('h2', { textContent: person.name }), none, one, many) }
  })
  let turn = 0, wide = 0, at = Date.now()
  const render = () => { wide = cards[0]?.node.clientWidth || 0; for (const c of cards) for (const [plot, d] of c.charts) if (plot.clientWidth) drawChart(plot, { ...d, width: plot.clientWidth }) }
  const load = async () => {
    const mine = ++turn, now = new Date(), by = pastNight.by, single = by === 'day', last = single ? pastNight.date : pastNight.end, span = { start: shift(last, 1 - NIGHTS[by]), end: shift(last, 1) }
    cards.forEach(c => c.node.classList.add('busy'))
    try {
      const got = await askAll(nightRequests(bed.people, span, now))
      if (mine !== turn || !title.isConnected) return
      let timed = true
      for (const c of cards) {
        const p = c.person.parts, days = nightsOf(c.person, span, got, states, now), minutes = (n, k) => n?.[k] === undefined ? null : m.minutesLeft({ ...states[p[k]], state: String(n[k]) }), slept = days.filter(d => d.night?.slept !== undefined)
        c.none.hidden = slept.length > 0; text(c.none, single ? 'No sleep was recorded for this day.' : 'No sleep was recorded for these days.'); c.one.hidden = !single; c.many.hidden = single || !slept.length; c.charts = []
        if (single) {
          const night = days[0].night; if (slept.length && !night.wake) timed = false
          c.box.paint(k => night?.[k] ?? null, [fact('Sleep Number', night?.number === undefined ? null : String(Math.round(night.number)))])
          continue
        }
        const scores = slept.filter(d => d.night.score !== undefined), open = x => pick(x.span.start, 'day'), short = t => by === 'week' ? day(t, { weekday: 'short' }) : day(t, { day: 'numeric' })
        const each = (value, more) => days.map(d => ({ t: d.start, name: periodName(d), span: d, v: value(d), ...more?.(d) })), sum = d => { const a = minutes(d.night, 'restful'), b = minutes(d.night, 'restless'); return a === null || b === null ? null : (a + b) / 60 }
        text(c.mean, scores.length ? `Average ${Math.round(scores.reduce((s, d) => s + d.night.score, 0) / scores.length)} over ${scores.length === 1 ? '1 night' : `${scores.length} nights`}. Select a bar for that night’s details.` : '')
        c.charts = [[c.score, { kind: 'bars', points: each(d => d.night?.score ?? null), full: 100, unit: 'Score', show: v => String(Math.round(v)), tick: short, label: `${c.person.name}’s sleep score each night`, pick: open }],
          [c.rest, { kind: 'bars', points: each(sum, d => sum(d) === null ? {} : { part: minutes(d.night, 'restful') / 60, says: `${m.duration(minutes(d.night, 'restful'))} restful, ${m.duration(minutes(d.night, 'restless'))} restless` }), unit: 'Hours', show: v => m.duration(Math.round(v * 60)), tick: short, label: `${c.person.name}’s restful and restless sleep each night`, pick: open }]]
        c.rows.replaceChildren(...[...slept].reverse().map(d => el('tr', {}, el('th', { scope: 'row' }, el('button', { className: 'plain', textContent: dated(d.start, { weekday: 'short' }), onclick: () => pick(d.start, 'day') })), ...[d.night.score === undefined ? null : String(Math.round(d.night.score)), ...['restful', 'restless'].map(k => { const v = minutes(d.night, k); return v === null ? null : m.duration(v) })].map(v => el('td', { textContent: v ?? 'No data' })))))
      }
      text(note, timed ? '' : 'Bedtime and wake time are kept for about 10 days. The other readings stay.')
      render()
    } catch { if (mine === turn && title.isConnected) text(note, 'The sleep history could not be loaded. It will be tried again in a few minutes.') }
    if (mine === turn) cards.forEach(c => c.node.classList.remove('busy'))
  }
  // A day inside the week or month already shown keeps it, so going back shows the same nights.
  const pick = (t, by = pastNight.by) => { const n = NIGHTS[by === 'day' ? pastNight.wide || 'week' : by], held = by === 'day' && t <= pastNight.end && t >= shift(pastNight.end, 1 - n); go({ by, date: t, end: held ? pastNight.end : t }) }
  const go = to => { pastNight = { ...pastNight, ...to }; if (pastNight.by !== 'day') pastNight.wide = pastNight.by; pastNight.today = pastNight.end === today(); refresh() }
  function refresh() {
    const now = today(); if (pastNight.today && pastNight.end !== now) { if (pastNight.date === pastNight.end) pastNight.date = now; pastNight.end = now }
    const { by, end } = pastNight, single = by === 'day', d = new Date(single ? pastNight.date : end), iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, held = views.contains(document.activeElement), step = { day: 'day', week: '7 days', month: '30 days' }[by]
    date.max = iso(new Date()); date.value = iso(d); next.disabled = +d >= now; back.setAttribute('aria-label', `Previous ${step}`); next.setAttribute('aria-label', `Next ${step}`)
    views.replaceChildren(choices('What to show', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], by, id => go({ by: id }))); if (held) views.querySelector('[aria-pressed=true]').focus()
    text(title, single ? periodName({ by: 'day', start: +d }) : `${dated(shift(end, 1 - NIGHTS[by]))} to ${dated(end)}`); text(about, single ? 'The sleep that ended on this day.' : 'Each night is listed by the day it ended.'); load()
  }
  setTimeout(refresh)
  painters.push(() => { if (title.isConnected && online && !document.hidden && Date.now() - at > 300000) { at = Date.now(); refresh() } })
  const watch = new ResizeObserver(() => { if (!title.isConnected) watch.disconnect(); else if (cards[0].node.clientWidth !== wide) render() }); setTimeout(() => { if (cards.length) watch.observe(cards[0].node) })
  return [el('section', { className: 'panel' }, el('label', { className: 'field' }, el('span', { textContent: 'Date' }), date), el('div', { className: 'field' }, el('span', { textContent: 'Show', 'aria-hidden': 'true' }), views), el('div', { className: 'period' }, back, title, next), about, note), el('div', { className: 'pair' }, ...cards.map(c => c.node))]
}

function bedPage() {
  const { beds } = kit
  if (!beds.length) return [el('h1', { textContent: 'Sleep Number' }), el('p', { className: 'lead', textContent: 'No Sleep Number bed found in Home Assistant. Once one is set up there, it appears here.' })]
  const views = el('div', { className: 'views' }, choices('View', [['now', 'Now'], ['history', 'History']], bedView, to => { bedView = to; build(); main.querySelector('.views [aria-pressed=true]').focus() }))
  if (bedView === 'history') return [el('h1', { textContent: 'Sleep Number' }), views, ...beds.flatMap(bed => [beds.length > 1 ? el('h2', { textContent: bed.name }) : null, ...bedHistory(bed)]).filter(Boolean)]
  return [el('h1', { textContent: 'Sleep Number' }), views, ...beds.flatMap(bed => {
    const sides = bed.sides.map(s => {
      const pic = bedPicture(), p = s.parts, sets = [p.head && controlSet(p.head, level('Head')), p.foot && controlSet(p.foot, level('Foot'))].filter(Boolean)
      painters.push(() => { pic.svg.toggleAttribute('hidden', !p.head && !p.foot); pic.set(Number(read(p.head)) || 0, Number(read(p.foot)) || 0); sets.forEach(x => x.paint()) })
      return el('section', { className: 'panel' }, el('div', { className: 'head' }, el('h2', { textContent: s.title })), pic.svg, ...sets.map(x => x.box), p.preset ? el('ul', {}, deviceRow(p.preset, '', 'Preset')) : null)
    })
    const ask = { Calibrate: 'Calibrate the bed? Nobody should be lying on it.' }
    const rest = bed.rest.map(r => deviceRow(r.id, '', r.name, ask[r.name] ? s => m.controlsFor(s).map(c => ({ ...c, label: 'Start', confirm: ask[r.name] })) : undefined))
    return [beds.length > 1 ? el('h2', { textContent: bed.name }) : null, el('div', { className: 'pair' }, ...bed.paired ? bed.people.map((p, i) => el('div', { className: 'half' }, sleeper(p), sides[i])) : [...bed.people.map(sleeper), ...sides]), rest.length ? el('section', { className: 'panel' }, el('h2', { textContent: 'Whole bed' }), el('ul', {}, ...rest)) : null].filter(Boolean)
  })]
}

function tempCard(group, note) {
  return el('section', { className: 'panel temps' }, el('div', { className: 'head' }, el('h2', { textContent: group.name }), note ? el('span', { className: 'sum', textContent: note }) : null), el('dl', { className: 'heats' }, ...group.items.map(item => {
    const value = el('dd'), goal = el('dd', { className: 'goal' }), humid = el('dd', { className: 'humid' })
    painters.push(() => {
      const s = states[item.id], wet = readHumidity(states[item.damp ? item.id : item.humidity]), now = item.damp ? wet : readTemp(s, reg.unit), to = goalOf(states[item.goal], reg.unit)
      text(value, now !== null ? item.damp ? showHumidity(now) : showTemp(now) : m.isDown(s) ? 'Not responding' : 'No reading'); value.classList.toggle('quiet', now === null)
      goal.hidden = !to; if (to) text(goal, `Set to ${showTemp(to)}`)
      humid.hidden = !item.humidity || wet === null && m.isDown(s); text(humid, wet === null ? 'No humidity reading' : `${showHumidity(wet)} humidity`)
    })
    return el('div', {}, el('dt', { textContent: item.name }), value, goal, humid)
  })))
}

function tempsPage() {
  const { rooms, gear } = buildTemps(states, reg), title = el('h1', { textContent: 'Temperature' })
  if (!rooms.length && !gear.length) return [title, el('p', { className: 'lead', textContent: 'Home Assistant has no temperature or humidity sensors yet. Add one there and it will appear here.' })]
  return [title, rooms.length ? el('div', { className: 'warmth rooms-now' }, ...rooms.map(r => tempCard(r))) : el('p', { className: 'lead', textContent: 'No room has a temperature sensor yet.' }),
    ...gear.length ? [el('h2', { className: 'part-title', textContent: 'Equipment' }), el('p', { className: 'sum', textContent: 'Readings inside printers and other devices, not the air in the room.' }), el('div', { className: 'warmth' }, ...gear.map(g => tempCard(g, g.area)))] : []]
}

const levels = { full: 'Full control', view: 'View only' }
async function setAccess(person, access) {
  if (access === person.access) return
  if (!online) return notice('Not connected to Home Assistant, so nothing was changed.')
  if (person.access === 'admin' && !await ask(`${person.name} is an administrator. Change to ${levels[access].toLowerCase()}? Only Home Assistant's own settings can make them an administrator again.`, 'Change')) return
  try { await conn.sendMessagePromise(ppl.changeRequest(person, access)) }
  catch (e) { notice(`${person.name} was not changed. ${e?.message || ''}`.trim()) }
  // What is shown afterwards is what Home Assistant now holds, not what was asked for.
  people = null; build()
}

// What the record of visits says about one person. The list of visits loads when it is opened.
function visitsOf(p) {
  if (!visits) return null
  if (visits.failed) return el('p', { className: 'note', textContent: 'The record of visits could not be loaded.' })
  const r = visits.people[p.id], fact = (label, value) => el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: value }))
  if (!r) return el('p', { className: 'note', textContent: 'No visits recorded yet.' })
  const facts = el('dl', { className: 'visits' }, fact('Last signed in', r.signedIn ? whenWords(r.signedIn) : 'Not recorded yet'), r.last ? fact('Last visit', whenWords(r.last.started)) : null, r.last ? fact('Time on last visit', spentWords(r.last.seconds)) : null, fact('Time in last 7 days', r.week ? spentWords(r.week) : 'None'))
  const log = el('div', { className: 'log' }), more = el('details', { open: visits.open.has(p.id) }, el('summary', { textContent: 'Activity' }), log)
  const show = list => log.replaceChildren(...list.map(v => el('section', {}, el('h3', { textContent: `${whenWords(v.started)}, ${spentWords(v.seconds)}` }), v.events.length ? el('ol', {}, ...v.events.map(e => el('li', {}, el('time', { dateTime: new Date(e.at).toISOString(), textContent: timeWords(e.at) }), el('span', { textContent: eventWords(e) })))) : el('p', { className: 'note', textContent: 'Nothing else was opened.' }))))
  const load = () => {
    const kept = visits, had = kept.lists.get(p.id)
    if (had) return show(had)
    log.replaceChildren(el('p', { className: 'sum', textContent: 'Loading…' }))
    activityPost(auth, 'read', { user: p.id }).then(a => { kept.lists.set(p.id, a.visits); show(a.visits) }).catch(() => log.replaceChildren(el('p', { className: 'error', textContent: 'The visits could not be loaded. Close this and open it again.' })))
  }
  more.addEventListener('toggle', () => { if (more.open) { visits?.open.add(p.id); load() } else visits?.open.delete(p.id) })
  return el('div', { className: 'visited' }, facts, r.last ? more : null)
}

// One switch for each camera. Quick changes one after another are saved in order, the newest last.
async function saveCameras(next) {
  allowed = next
  if (savingCameras) return
  savingCameras = true
  try { let sent; do { sent = allowed; await camerasPost(auth, 'save', { cameras: sent }) } while (sent !== allowed) }
  catch { allowed = undefined; await loadAllowed(); notice('The camera choice was not saved. Try again.') }
  savingCameras = false; paint()
}
function camerasPanel() {
  const list = el('div', { className: 'people' })
  const show = () => {
    const all = cams.listCameras(states, reg)
    if (allowed === undefined || allowed === false) return list.replaceChildren(el('p', { className: 'error', textContent: 'The camera choice could not be loaded. Open this tab again to retry.' }))
    if (!all.length) return list.replaceChildren(el('p', { className: 'sum', textContent: 'Home Assistant has no cameras.' }))
    list.replaceChildren(el('ul', {}, ...all.map(c => {
      const state = el('span', { className: 'said' }), flip = el('button', { className: 'switch', role: 'switch', 'aria-label': `Show ${c.name} to view only people`, onclick: () => {
        if (allowed === undefined || allowed === false) return
        saveCameras(cams.changed(allowed, c.id, !cams.mayShow(c.id, allowed), all)); paint()
      } }, el('span'))
      painters.push(() => { const on = cams.mayShow(c.id, allowed); flip.setAttribute('aria-checked', String(on)); text(state, on ? 'Shown' : 'Hidden') })
      return el('li', { className: 'row' }, el('div', { className: 'who' }, el('span', { className: 'name', textContent: c.name }), c.room ? el('span', { className: 'note', textContent: c.room }) : null), state, flip)
    })))
    paint()
  }
  if (allowed === undefined || allowed === false) { list.append(el('p', { className: 'sum', textContent: 'Loading…' })); loadAllowed().then(() => { if (list.isConnected) show() }) }
  else show()
  return [el('h2', { className: 'part-title', textContent: 'Cameras for view only people' }), el('p', { className: 'sum', textContent: 'Choose the cameras that everyone set to View only can see on this page. After your first change here, new cameras stay hidden until you turn them on.' }), el('section', { className: 'panel' }, list),
    el('p', { className: 'when', textContent: 'This applies to this page only. Home Assistant has no setting to hide a camera from someone, so a person who signs in to Home Assistant itself or its phone app can still find every camera there.' })]
}

function peoplePage() {
  const list = el('div', { className: 'people' }), title = el('h1', { textContent: 'People' })
  const show = () => list.replaceChildren(el('ul', {}, ...people.map(p => el('li', { className: 'row' },
    el('div', { className: 'who' }, el('span', { className: 'name', textContent: p.name + (p.you ? ' (you)' : '') }), el('span', { className: 'note', textContent: [p.username && `Signs in as ${p.username}`, ...p.notes].filter(Boolean).join('. ') })),
    p.fixed ? el('span', { className: 'said', textContent: 'Administrator' })
      : choices(`What ${p.name} can do`, [...p.access === 'admin' ? [['admin', 'Administrator']] : [], ...Object.entries(levels)], p.access, to => setAccess(p, to)), visitsOf(p)))))
  if (people) show()
  else {
    list.append(el('p', { className: 'sum', textContent: 'Loading…' }))
    conn.sendMessagePromise({ type: 'config/auth/list' }).then(users => { people = ppl.buildPeople(users, me); if (list.isConnected) show() })
      .catch(() => list.replaceChildren(el('p', { className: 'error', textContent: 'Home Assistant did not send its list of people. Refresh the page to try again.' })))
  }
  const about = el('p', { className: 'when' }), explain = () => text(about, visits?.since ? `Visits to this page are recorded since ${day(visits.since, { month: 'long', day: 'numeric' })} and kept for 90 days. Time counts only while the page is on screen and in use. Someone who stays signed in can visit without signing in again. Home Assistant's own app is not included.` : '')
  if (visits) explain()
  else activityPost(auth, 'read', {}).catch(() => ({ failed: true })).then(a => { visits = { ...a, lists: new Map(), open: new Set() }; if (list.isConnected) { explain(); if (people) show() } })
  return [title, el('p', { className: 'lead', textContent: 'View only people see everything here, including sleep data, except the cameras you hide below. They can’t control devices. That limit is made in Home Assistant, so it applies there too.' }), el('section', { className: 'panel' }, list), about,
    el('p', { className: 'when', textContent: 'To add or remove someone, use Settings, People in Home Assistant.' }), ...camerasPanel()]
}

// One change after another is saved in order, the newest last. The page is drawn again with what was chosen.
async function saveSettings(change) {
  if (settingsFailed) return notice('Your settings could not be loaded, so nothing was changed. Refresh the page to try again.')
  settings = { ...settings, ...change }; header(); build()
  if (savingSettings) return
  savingSettings = true
  try { let sent; do { sent = settings; await settingsPost(auth, 'save', { settings: sent }) } while (sent !== settings) }
  catch { await loadSettings(); build(); notice('That was not saved. Try again.') }
  savingSettings = false
}
const pickOne = (id, label, options, now, save) => {
  const box = el('select', { id, onchange: () => { save(box.value); $(id)?.focus() } }, ...options.map(([value, name]) => el('option', { value, textContent: name })))
  box.value = now
  return el('div', { className: 'option' }, el('label', { htmlFor: id, textContent: label }), box)
}

function settingsPage() {
  const title = el('h1', { textContent: 'Settings' })
  if (settingsFailed) return [title, el('p', { className: 'lead', textContent: 'Your settings could not be loaded. Refresh the page to try again.' })]
  const all = set.everything(states, reg, settings), without = (from, key) => Object.fromEntries(Object.entries(from).filter(([k]) => k !== key))

  const name = el('input', { type: 'text', id: 'set-name', maxLength: 40, value: settings.name, placeholder: 'My home', autocomplete: 'off', onchange: () => saveSettings({ name: name.value.trim() }) })

  const plugs = all.plugs.map(p => [p.id, p.name]), auto = '(auto)'
  const more = {
    bambu: () => all.printers.length && plugs.length ? all.printers.map((p, i) => {
      const guess = power.plugFor(p, all.plugs, all.printers, without(settings.plugs, p.id)), kept = settings.plugs[p.id]
      const gone = kept && !all.plugs.some(x => x.id === kept) ? [[kept, 'A plug that is no longer there']] : []
      return pickOne(`set-plug-${i}`, `Power plug for ${p.name}`, [[auto, `By name (${guess ? guess.name : 'none found'})`], ['', 'No plug'], ...plugs, ...gone], kept ?? auto, v => saveSettings({ plugs: v === auto ? without(settings.plugs, p.id) : { ...settings.plugs, [p.id]: v } }))
    }) : [],
    sleep: () => all.beds.filter(twoSides).map((b, i) => pickOne(`set-side-${i}`, `Right side of ${all.beds.length > 1 ? b.name : 'the bed'}`, [['', 'Not chosen'], ...b.people.map(p => [p.name, p.name]).sort((a, z) => a[1].localeCompare(z[1]))], b.paired ? settings.right[b.id] : '', v => saveSettings({ right: v ? { ...settings.right, [b.id]: v } : without(settings.right, b.id) }))),
    fridge: () => plugs.length ? [pickOne('set-fridge', 'Power plug for the refrigerator', [['', 'By name'], ...plugs, ...settings.fridge && !all.plugs.some(x => x.id === settings.fridge) ? [[settings.fridge, 'A plug that is no longer there']] : []], settings.fridge, v => saveSettings({ fridge: v }))] : [],
  }
  const part = (id, title, state, ...kids) => fold(el, { id, title, state, part: true }, ...kids), parts = { bambu: ['Power plugs', n => many(n, 'printer')], sleep: ['Sides of the bed', n => many(n, 'bed')], fridge: ['Power plug', () => '1 choice'] }
  const found = set.INTEGRATIONS.filter(one => set.found(one.id, all)), off = found.filter(one => settings.off.includes(one.id)).length
  const gear = el('ul', {}, ...set.INTEGRATIONS.map(one => {
    const here = set.found(one.id, all), on = !settings.off.includes(one.id), id = `set-${one.id}`
    const flip = here ? el('button', { id, className: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': `Show ${one.name}`, onclick: () => { saveSettings({ off: on ? [...settings.off, one.id] : settings.off.filter(x => x !== one.id) }); $(id)?.focus() } }, el('span')) : null
    const how = here ? null : part(`add-${one.id}`, 'How to add it', '', el('p', {}, one.how, one.guide ? ' ' : '', one.guide ? el('a', { href: one.guide, target: '_blank', rel: 'noreferrer', textContent: 'Read its guide' }) : ''))
    const inner = on && (here || one.id === 'fridge') ? more[one.id]?.() || [] : [], [title, count] = parts[one.id] || []
    return el('li', { className: 'row' }, el('div', { className: 'who' }, el('span', { className: 'name', textContent: one.name }), el('span', { className: 'note', textContent: here ? `${one.count(all)} in Home Assistant` : 'Not found in Home Assistant' })), flip,
      el('div', { className: 'under' }, inner.length ? part(`equipment-${one.id}`, title, count(inner.length), ...inner) : null, how))
  }))

  const spots = homeMap?.floors.length ? roomList().filter(r => homeMap.floors.some(f => f.rooms.some(x => x.area === r.id))).map(r => [r.id, r.name]) : []
  const doorPicks = spots.length ? doorsOn(homeMap, roomList(), states, reg, kit).map((d, i) => {
    const chosen = settings.doors[d.id], own = spots.find(([id]) => id === d.room)[1], gone = chosen && !spots.some(([id]) => id === chosen) ? [[chosen, 'A room that is no longer on the map']] : []
    return pickOne(`set-door-${i}`, `${d.name}: footprints in`, [[auto, `Its own room (${own})`], ['', 'No footprints'], ...spots.filter(([id]) => id !== d.room), ...gone], chosen ?? auto, v => saveSettings({ doors: v === auto ? without(settings.doors, d.id) : { ...settings.doors, [d.id]: v } }))
  }) : []

  const link = settings.links, label = el('input', { type: 'text', id: 'link-name', maxLength: 30, required: true, autocomplete: 'off', placeholder: 'Router' }), address = el('input', { type: 'url', id: 'link-url', maxLength: 300, required: true, pattern: 'https?://.+', title: 'An address that starts with https:// or http://', placeholder: 'https://', autocomplete: 'off' })
  const add = el('form', { className: 'add', onsubmit: e => { e.preventDefault(); saveSettings({ links: [...settings.links, { name: label.value.trim(), url: address.value.trim() }] }) } }, el('div', {}, el('label', { htmlFor: 'link-name', textContent: 'Name' }), label), el('div', {}, el('label', { htmlFor: 'link-url', textContent: 'Address' }), address), el('button', { textContent: 'Add link' }))
  const panel = (heading, state, about, ...kids) => el('section', { className: 'panel' }, fold(el, { id: heading.toLowerCase(), title: heading, state }, el('p', { className: 'sum', textContent: about }), ...kids))
  return [title, el('p', { className: 'lead', textContent: 'Only administrators see this tab. What you choose applies to everyone who signs in here, and is saved as you go.' }), versionLine(forUpdates),
    el('div', { className: 'set' }, panel('Name', settings.name || 'Not set', 'Shown at the top of the page.', el('div', { className: 'option' }, el('label', { htmlFor: 'set-name', textContent: 'Name of your home' }), name)),
      panel('Logo', logoState(), aboutLogo, ...logoSettings(forCalendar)),
      looksHere.length > 1 ? panel('Look', 'The setup page', aboutLook(looksHere), lookButtons(el, 'setup', looksHere)) : '',
      panel('Equipment', `${found.length} found${off ? `, ${off} turned off` : ''}`, 'These get their own tab or card once Home Assistant has them. Turned off, their devices are listed with their rooms like any other.', gear),
      panel('Calendar', calendarState(), 'Optional. Shows an Apple, Google or public calendar, or any other calendar in Home Assistant.', ...calendarSettings(forCalendar)),
      panel('Map', homeMap?.floors.length ? `Footprints stay ${settings.walk} seconds` : 'How to make one', 'Your home as a floor plan or in 3D, with your devices on it. The i has the steps.', el('ul', { className: 'map-kinds' }, ...[['map', 'Floor plan'], ['map3d', '3D map']].map(([id, name]) => el('li', { className: 'row' }, el('span', { className: 'name', textContent: name }), mapHelp({ el, btn: '', rooms: () => roomsFor(roomList(), states, reg, kit, homeMap) }, id)))),
        ...homeMap?.floors.length ? [el('p', { className: 'sum', textContent: 'Footprints walk around in a room while something moves there. New motion starts the time again. A door that opens or closes counts too.' }), pickOne('set-walk', 'Footprints stay after motion', WALKS.map(n => [String(n), `${n} seconds`]), String(settings.walk), v => saveSettings({ walk: Number(v) })), doorPicks.length ? part('map-doors', 'Footprints at doors', many(doorPicks.length, 'door'), ...doorPicks) : null] : []),
      panel('Links', link.length ? many(link.length, 'link') : 'None', `Up to ${set.MOST_LINKS} links to other pages, shown at the top.`, link.length ? el('ul', {}, ...link.map((l, i) => el('li', { className: 'row' }, el('div', { className: 'who' }, el('span', { className: 'name', textContent: l.name }), el('span', { className: 'note', textContent: l.url })), el('button', { textContent: 'Remove', 'aria-label': `Remove ${l.name}`, onclick: () => saveSettings({ links: settings.links.filter((_, n) => n !== i) }) })))) : null, link.length < set.MOST_LINKS ? add : null))]
}

const PAGES = { dash: dashPage, rooms: roomsPage, map: drawMap, map3d: draw3d, lights: lightsPage, temps: tempsPage, printers: printersPage, solar: solarPage, bed: bedPage, people: peoplePage, settings: settingsPage, calendar: () => [el('h1', { textContent: 'Calendar' }), calendarPage(forCalendar)] }
// The looks that can be chosen here: see /look.js.
let looksHere = []
// Tabs and cards from the custom folder.
let cards = []
const customHome = () => homeFor({ el, row: deviceRow, readings, painters, states: () => states, reg: () => reg, send, controls: () => !viewOnly })
const customFailed = what => () => el('p', { className: 'hint', textContent: `${what} has a mistake in it and could not be shown. The browser’s console says what it is.` })
async function loadCustom() {
  let mine
  try { mine = await import('/custom/custom.js') } catch (e) { setTimeout(() => { throw e }); return notice('The custom folder has a mistake in it, so your own tabs are not shown.') }
  looksHere = looksFrom(mine); cards = cardsOf(mine); begin = startOf(mine); settings = set.withDefaults(kept, begin)
  for (const t of tabsOf(mine)) {
    const name = 'custom-' + t.id
    if (PAGES[name]) continue
    PAGES[name] = () => drawn(t.draw, customHome(), customFailed('This tab'))
    $('tab-people').before(el('button', { id: 'tab-' + name, textContent: t.name, onclick: () => open(name) }))
  }
}
const outline = () => page + '|' + Object.keys(states).sort().join()
function build() {
  if (!PAGES[page]) page = 'dash'
  kit = set.equipment(states, reg, settings)
  for (const name of Object.keys(PAGES)) $('tab-' + name).hidden = ['people', 'settings'].includes(name) ? !me?.is_admin : name === 'map' ? !me?.is_admin && !(allows(settings.maps, 'map') && homeMap?.floors.length) : name === 'map3d' ? !allows(settings.maps, 'map3d') || !me?.is_admin && !house3d : name === 'calendar' ? !calendarHere(viewOnly) : !set.tabHere(name, kit)
  // Before the first readings arrive, nothing has been found yet, so the page that was asked for stays.
  if ($('tab-' + page).hidden && (Object.keys(states).length || ['people', 'settings', 'calendar'].includes(page))) page = 'dash'
  painters = [airPainter()]; shape = outline()
  $('looks').hidden = !!me?.is_admin; if (!$('looks').childNodes.length) $('looks').append(...looksHere.map(([look, name]) => el('button', { type: 'button', className: 'plain', textContent: `Switch to ${name}`, onclick: () => pick(look, location.hash) })))
  main.replaceChildren(...viewOnly ? [el('p', { className: 'hint viewer', textContent: `View only. Your account can look at what is here but not control it.${allowed === false ? ' The cameras could not be loaded. Refresh the page to try again.' : ''}` })] : [], ...PAGES[page]())
  for (const name of Object.keys(PAGES)) $('tab-' + name).setAttribute('aria-pressed', String(page === name))
  const tab = $('tab-' + page), row = tab.parentElement
  row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  const here = $('room-list')?.querySelector('[aria-current]'), beside = here?.parentElement
  if (here) beside.scrollLeft = here.offsetLeft - beside.offsetLeft - (beside.clientWidth - here.offsetWidth) / 2
  endCameras()
  paint()
}
const paint = () => { painters.forEach(f => f()); for (const cam of cameras.values()) if (cam.node.isConnected) cam.tick?.() }
const open = to => { page = to; people = visits = null; if (me?.is_admin && !savingCameras) allowed = undefined; recorder?.note('page', to); history.replaceState(null, '', to === 'dash' ? '/setup/' : '#' + to + (to === 'rooms' && room !== null ? '/' + encodeURIComponent(room) : to === 'map' && placeNow() ? '/' + encodeURIComponent(placeNow()) : to === 'map3d' && placeIn3d() ? '/' + encodeURIComponent(placeIn3d()) : '')); if (reg) build(); scrollTo(0, 0) }

function setOnline(yes) {
  online = yes; document.body.classList.toggle('stale', !yes)
  if (!yes && reg) paint()
  text($('link'), yes ? 'Live' : 'Reconnecting. What you see may be out of date.')
}

function signInPage(message) {
  $('bar').hidden = $('air').hidden = true; $('links').replaceChildren(); text($('home-name'), ''); document.body.classList.remove('stale')
  let flow = null, first = null
  const field = (label, props) => { const input = el('input', { required: true, autocapitalize: 'none', spellcheck: false, ...props }); return { input, box: el('div', {}, el('label', { htmlFor: props.id, textContent: label }), input) } }
  const user = field('Username', { type: 'text', id: 'username', name: 'username', autocomplete: 'username' }), pass = field('Password', { type: 'password', id: 'password', name: 'password', autocomplete: 'current-password' })
  const code = field('Two-step code', { type: 'text', id: 'code', name: 'code', autocomplete: 'one-time-code', inputmode: 'numeric' })
  const error = el('p', { className: 'error', role: 'alert', textContent: message || '' }), go = el('button', { className: 'go', textContent: 'Sign in' }), fields = el('div', {}, user.box, pass.box)
  const submit = async e => {
    e.preventDefault()
    if (go.disabled) return
    go.disabled = true; go.textContent = 'Signing in…'; error.textContent = ''
    if (!flow) first = { username: user.input.value, password: pass.input.value }
    // Some codes have to go with the name and password, see src/worker.mjs. They are dropped as soon as the sign-in ends.
    const answer = await signIn(flow ? { ...first, flow, code: code.input.value } : first)
    if (answer.done) return location.reload()
    go.disabled = false; go.textContent = 'Sign in'; error.textContent = answer.error || ''
    if (answer.flow && !flow) { flow = answer.flow; if (!answer.whole) first = null; pass.input.value = ''; fields.replaceChildren(code.box) }
    else if (answer.restart) { flow = first = null; fields.replaceChildren(user.box, pass.box) }
    const next = flow ? code.input : pass.input
    next.value = ''; next.focus()
  }
  main.replaceChildren(el('form', { className: 'signin', onsubmit: submit }, el('h1', { textContent: 'Home Assistant' }), el('p', { className: 'lead', textContent: 'Sign in with your Home Assistant username and password.' }), fields, error, go, el('p', { className: 'note', textContent: 'Visits and the pages opened here are recorded for the administrator.' })))
  // The other looks can be chosen here too.
  import('/custom/custom.js').catch(() => null).then(mine => { const all = looksFrom(mine); if (all.length > 1) main.querySelector('.signin .lead')?.after(lookButtons(el, 'setup', all)) })
}

// Home Assistant refuses controls by itself. This is only so the page doesn't offer what would be refused.
async function whoAmI() {
  me = await conn.sendMessagePromise({ type: 'auth/current_user' })
  $('who').replaceChildren(el('span', { className: 'as', textContent: 'Signed in as ' }), el('strong', { textContent: me.name || 'an unnamed user' }))
  const was = viewOnly
  viewOnly = !me.is_admin && await conn.sendMessagePromise(ppl.accessCheck).then(() => false, e => ppl.isRefusal(e) || was)
  sift()
  return was !== viewOnly
}

// The home's name and links, from the Settings tab.
function header() {
  document.title = settings.name || 'Lanternbeam'; text($('home-name'), settings.name)
  $('links').replaceChildren(...settings.links.map(l => el('a', { href: l.url, textContent: l.name, rel: 'noreferrer', onclick: () => { recorder?.note('link', l.name); recorder?.report(true) } })))
}
async function loadSettings() {
  try { kept = (await settingsPost(auth, 'read')).settings; settings = set.withDefaults(kept, begin); settingsFailed = false } catch { settingsFailed = true }
  header()
}

async function load3d() { try { house3d = (await housePost(auth, 'read')).house } catch { house3d = undefined } }
async function loadMap() { try { homeMap = (await mapPost(auth, 'read')).map } catch { homeMap = undefined } }

function sift() { const now = ahead(allStates, pressed); [states, reg] = viewOnly ? cams.withoutHidden(now, allReg, allowed) : [now, allReg] }
// Says so when a device never confirmed a press.
function unanswered() {
  const never = settle(pressed, allStates)
  if (never.length && online) notice(`${never.length > 1 ? `${never.length} devices` : m.nameOf(allStates[never[0]])} did not confirm that. What you see is what Home Assistant last heard.`)
  return never.length > 0
}
// Says whether the choice changed. When it can't be reached, the last known one stays. Without one, no camera is shown.
async function loadAllowed() {
  const was = JSON.stringify(allowed)
  try { allowed = (await camerasPost(auth, 'read')).cameras } catch { allowed ??= was === 'null' ? null : false }
  sift()
  return JSON.stringify(allowed) !== was
}
// An administrator may have changed what this account may do or see.
const checkAccess = async () => { const role = await whoAmI(), choice = viewOnly && await loadAllowed(); if (role || choice) build() }

async function registries() {
  const [config, areas, devices, entities, floors] = await Promise.all([conn.sendMessagePromise({ type: 'get_config' }).catch(() => null), ...['area', 'device', 'entity', 'floor'].map(k => conn.sendMessagePromise({ type: `config/${k}_registry/list` }))])
  allReg = { areas, devices, entities, floors, unit: config?.unit_system?.temperature }
  sift()
}

// The record of visits. If it can't be reached, the page works the same.
function record() {
  const box = window.sessionStorage, signedIn = box.getItem('just-signed-in') === '1'
  box.removeItem('just-signed-in')
  recorder = visitRecorder({ post: (act, body, last) => activityPost(auth, act, body, last), where: () => page, visible: () => !document.hidden, resume: () => box.getItem('visit'), keep: id => box.setItem('visit', id) })
  recorder.start(signedIn)
  for (const kind of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(kind, () => recorder.touch(), { passive: true, capture: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) recorder.report(true); else recorder.touch() })
  setInterval(() => recorder.step(), 5000)
}

async function start() {
  auth = currentLogin()
  if (!auth) return signInPage()
  openLogo()
  main.replaceChildren(el('p', { className: 'lead', textContent: 'Connecting to Home Assistant…' }))
  try { conn = await createConnection({ auth, setupRetry: 2 }); await Promise.all([registries(), whoAmI(), loadSettings(), loadMap(), load3d(), loadCustom(), loadCalendar(auth), loadLogo(auth)]) }
  catch (e) {
    if (e === ERR_INVALID_AUTH) { forget(); return signInPage('Your sign-in ended. Sign in again.') }
    main.replaceChildren(el('p', { className: 'lead', textContent: 'Home Assistant could not be reached. Check that it is running and that remote access is on.' }), el('div', { className: 'controls' }, el('button', { className: 'go', textContent: 'Try again', onclick: () => location.reload() }), el('button', { textContent: 'Sign in again', onclick: () => { forget(); signInPage() } })))
    return
  }
  $('bar').hidden = false; setOnline(true); record()
  if (viewOnly) loadAllowed().then(() => build())
  if (me?.is_admin) lookForUpdate(() => auth)
  conn.addEventListener('ready', () => { setOnline(true); people = null; for (const cam of cameras.values()) if (cam.view.state !== 'idle') cam.view.stop(); Promise.all([registries(), whoAmI(), savingSettings ? null : loadSettings(), homeMap === undefined ? loadMap() : null, house3d === undefined ? load3d() : null, loadCalendar(auth)]).then(() => { build(); loadMotion(); if (viewOnly) return loadAllowed().then(changed => { if (changed) build() }) }).catch(() => {}) })
  conn.addEventListener('disconnected', () => setOnline(false))
  conn.addEventListener('reconnect-error', (_, e) => { if (e === ERR_INVALID_AUTH) { forget(); signInPage('Your sign-in ended. Sign in again.') } })
  let queued = false, waiting
  for (const kind of ['area', 'device', 'entity', 'floor']) conn.subscribeEvents(() => { clearTimeout(waiting); waiting = setTimeout(() => registries().then(build).catch(() => {}), 1000) }, `${kind}_registry_updated`).catch(() => {})
  let first = true
  subscribeEntities(conn, next => {
    for (const [id, s] of Object.entries(next)) if (s !== states[id] && (id.startsWith('binary_sensor.') || id.startsWith('event.'))) { dash.noteMotion(moved, id, s); noteDoor(swung, id, s) }
    allStates = next; unanswered(); sift()
    if (first) { first = false; loadMotion() }
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; outline() === shape ? paint() : build() })
  })
  setInterval(() => { if (unanswered()) redraw(); else if (online && !document.hidden) paint() }, 10000)
  setInterval(() => { if (online && !document.hidden && !me.is_admin) checkAccess().catch(() => {}) }, 5 * 60000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && online && !me.is_admin) checkAccess().catch(() => {}) })
}

for (const name of Object.keys(PAGES)) $('tab-' + name).onclick = () => open(name)
$('signout').onclick = async () => { const old = auth; recorder?.note('out', 'out'); recorder?.report(true); sessionStorage.removeItem('visit'); conn?.close(); forget(); states = allStates = {}; pressed.clear(); reg = allReg = null; try { await old.revoke() } catch { forget() } location.replace('/') }
start()

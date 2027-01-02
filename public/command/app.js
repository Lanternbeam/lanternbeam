// The page that all looks share; skin.js says which it is: signing in, following Home Assistant, and drawing. What things mean is worked out in house.js, guard.js and assist.js, which are tested.
import { callService, createConnection, subscribeEntities } from '/vendor/haws/index.js'
import { ERR_INVALID_AUTH } from '/vendor/haws/errors.js'
import { currentLogin, forget, signIn, sitePost } from '/auth.js'
import { visitRecorder } from '/activity.js'
import { cardsOf, drawn as own, homeFor, startOf, tabsOf } from '/custom.js'
import { address, isUsual, lookButtons, looksFrom, nameOf, pick, themesFrom } from '/look.js'
import { live } from '/command/live.js'
import { cameraView, leftCameras, restartCameras, tickCameras } from '/command/cams.js'
import { card, deviceRow, extra, picks, reading, toggle } from '/command/controls.js'
import { solarPage } from '/command/energy.js'
import { mapPage, openAt } from '/command/mapview.js'
import { house3dPage, openAt as openIn3d } from '/house3dview.js'
import { allows, isMap, mapsHere, mapToOpen } from '/maps.js'
import { calendarHere, calendarPage, loadCalendar, todayCard, todayHere } from '/calview.js'
import { lookForUpdate, running, updateBadge } from '/updateview.js'
import { forgetPeople, peoplePage } from '/command/people.js'
import { plugSwitch, printersPage } from '/command/printers.js'
import { forCalendar, loadSettings, save as saveSettings, settingsPage } from '/command/settings.js'
import { ask as askHome, wordsFor } from '/command/assist.js'
import { check, guarded } from '/command/guard.js'
import { skin } from '/command/skin.js'
import { keepTitles } from '/stay.js'
import { loadLogo, openLogo, showLogo } from '/logoview.js'
import { fridgeCard, sleepPage, tempsPage } from '/command/rest.js'
import { areaChart, art, barList, el, icon, say } from '/command/ui.js'
import * as h from '/command/house.js'
import * as m from '/model.js'
import * as sun from '/solar.js'
import * as dash from '/dashboard.js'
import { byFloor, cardOf } from '/lights.js'
import { houseSwitch, lightsPage as drawLights, openOrder, roomDevices, roomScenes } from '/lightsview.js'
import { period } from '/periods.js'
import { keeper } from '/keep.js'
import { hasNight, hasOwn, idsIn, keepLayout, layoutOf, setNight, setOwn as setTheme, sunNow, swapped, tidyAll } from '/layouts.js'
import { fit, quickTabs, setOwn, tallOf, KEY as PLACED, shown, WIDGETS } from '/widgets.js'
import { cardEntry, dropOwn, isShared, keepOwn, KEY as OWN, MOST_OWN, ownEntries, thingsFor, tidyOwn, widgetsOf } from '/ownwidgets.js'
import { makeWidget } from '/makewidget.js'
import { drawParts } from '/command/own.js'
import { DRAW, HERE } from '/command/widgets.js'
import { setFold } from '/folds.js'
import { accessCheck, isRefusal } from '/people.js'
import { withoutHidden } from '/cameras.js'
import { equipment, withDefaults } from '/settings.js'
import { noteDoor } from '/steps.js'
import { ahead, asksFor, carried, press, refused, settle } from '/pressed.js'
import { readHumidity, readTemp, showHumidity, showTemp } from '/temperature.js'

const $ = id => document.getElementById(id), app = $('app')
const TABS = skin.tabs, HOME = address(skin.id)
const titled = title => skin.titles[title] ? [el('span', { textContent: skin.titles[title] }), el('small', { className: 'plain', textContent: title })] : [el('span', { textContent: title })]
const MORE = { automations: 'Automations', integrations: 'Integrations' }
const where = () => { const at = location.hash.slice(1).split('/')[0], p = skin.was?.[at] || at; return TABS.some(t => t[0] === p) || MORE[p] || p === 'map3d' ? p : 'dash' }
let auth, conn, all = {}, allReg = null, states = {}, reg = null, kit = null, me = null, viewOnly = false, online = false, page = where(), room = decodeURIComponent(location.hash.split('/')[1] || ''), painters = [], shape = ''
let looks = looksFrom(), name = nameOf(looks, skin.id), title = '', begin = {}, recorder = null, pipelines = null, solarLine = [], frame = {}, cards = []
const post = (who, path, body = {}) => sitePost(who, path, body)
// What stands at the top: the skin's own name, unless the custom folder gave another.
const brand = () => skin.brand && isUsual(skin.id, name) ? skin.brand : name
// The open room, for the creature that belongs to it.
const roomName = () => ['map', 'map3d', 'devices'].includes(page) && room ? reg?.areas.find(a => a.area_id === room)?.name || '' : ''
// How many lights are on, and the sky outside, for a skin that draws them.
function sceneNow() { if (!core?.home) return; const l = h.lightsNow(kit, states), w = h.weatherNow(kit, states, reg.unit), hour = new Date().getHours(), sun = states['sun.sun']?.state; core.home({ share: l.known ? l.on / l.known : 0, night: sun ? sun === 'below_horizon' : hour < 7 || hour > 18, icon: w?.icon || '' }) }
const moved = new Map(), swung = new Map(), pressed = new Map()
const stored = JSON.parse(localStorage.getItem('command-choices') || '{}'), choices = { voice: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, pipeline: '', ...stored }
const choose = (k, v) => { choices[k] = stored[k] = v; localStorage.setItem('command-choices', JSON.stringify(stored)) }

let noticeTimer
function notice(words) { clearTimeout(noticeTimer); say($('notice'), words); $('notice').hidden = false; noticeTimer = setTimeout(() => { $('notice').hidden = true }, 7000) }
function sure(question, yes) {
  return new Promise(done => {
    const box = $('ask'); say($('ask-text'), question); say($('ask-yes'), yes); box.returnValue = ''
    $('ask-yes').onclick = () => box.close('yes'); $('ask-no').onclick = () => box.close(''); box.onclose = () => done(box.returnValue === 'yes'); box.showModal(); $('ask-no').focus()
  })
}

// ---- Sending ----
async function send(ids, domain, service, data = {}, question) {
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  if (question && !await sure(question, 'Yes')) return
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  const to = !Object.keys(data).length && { turn_on: 'on', turn_off: 'off' }[service], made = to ? press(pressed, ids, to, all) : []
  if (made.length) refresh()
  try { await callService(conn, domain, service, data, { entity_id: ids }); carried(made) }
  catch (e) { if (made.length) { refused(pressed, made); refresh() } notice(isRefusal(e) ? 'Your account is view only, so it can’t control anything here.' : `That did not work. ${e?.message || ''}`.trim()) }
}
// One press on a control from the shared model.js. Those that ask first say what they will do.
async function control(id, c, service, data = {}) {
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  if (c.confirm && !await sure(c.confirm, c.label || 'Yes')) return
  // The device may have changed or the connection dropped while the question was open.
  if (!online) return notice('Not connected to Home Assistant, so nothing was sent.')
  const to = asksFor(c, service, data), made = to ? press(pressed, id, to, all) : []
  if (made.length) refresh()
  try { await callService(conn, c.domain, service, data, { entity_id: id }); carried(made) }
  catch (e) { if (made.length) { refused(pressed, made); refresh() } notice(isRefusal(e) ? 'Your account is view only, so it can’t control anything here.' : `${states[id] ? m.nameOf(states[id]) : 'That device'} did not respond to that. ${e?.message || ''}`.trim()) }
}
// What the other files see of all this. See live.js.
Object.defineProperties(live, Object.fromEntries(Object.entries({ states: () => states, reg: () => reg, kit: () => kit, me: () => me, viewOnly: () => viewOnly, online: () => online, go: () => go, auth: () => auth, conn: () => conn, looks: () => looks, begin: () => begin }).map(([k, get]) => [k, { get }])))
Object.assign(live, { send, calm: () => choices.calm, control, sure, notice, moved, swung, settings: withDefaults(), settingsFailed: false, themes: themesFrom(null, skin.id, looks), allowed: undefined, map: undefined, mapFailed: false, house: null, onPaint: f => painters.push(f), paint: () => paint(), build: keep => build(keep), loadAllowed, rooms: () => m.buildRooms(states, reg, new Set([...kit.stations.map(s => s.plug?.device), kit.fridge?.device].filter(Boolean)), live.settings.off) })

// ---- The assistant ----
const talk = { state: 'idle', said: '', reply: '', job: null, conversation: null, typing: false, turn: 0 }
const sound = new Audio()
let core, wave
const LINES = { thinking: 'Working on it', speaking: '' }
function setTalk(state, more = {}) { Object.assign(talk, more, { state }); core?.set(online || state !== 'idle' ? state : 'off'); wave?.set(state); paintTalk() }
const pipeNow = () => pipelines?.list.find(p => p.id === (choices.pipeline || pipelines.preferred))
function stopTalk() { talk.turn++; talk.job?.stop(); talk.job = null; sound.pause(); setTalk('idle') }
const troubled = (turn, e) => { if (turn !== talk.turn || e?.code === 'stopped') return; talk.job = null; setTalk('error', { reply: wordsFor(e) }) }

async function answer(text, turn = ++talk.turn) {
  const risk = check(text, guarded(kit, reg.areas, id => reg.devices.find(d => d.id === id)?.area_id)); talk.job = null
  if (risk?.refuse) return setTalk('error', { said: text, reply: risk.refuse })
  if (risk?.ask) { setTalk('thinking', { said: text, reply: '' }); if (!await sure(risk.ask, 'Send it')) return setTalk('idle', { reply: 'Nothing was sent.' }); if (turn !== talk.turn) return }
  setTalk('thinking', { said: text, reply: '' })
  const job = talk.job = askHome(conn, { text, pipeline: choices.pipeline || undefined, conversation: talk.conversation, speak: choices.voice && !!pipeNow()?.tts_engine })
  try {
    const got = await job.answer; if (turn !== talk.turn) return
    talk.job = null; talk.conversation = got.conversation; const reply = got.reply || (got.ok ? 'Done.' : 'Home Assistant could not do that.')
    if (!got.sound) return setTalk(got.ok ? 'idle' : 'error', { reply })
    setTalk('speaking', { reply })
    sound.src = new URL(got.sound, auth.data.hassUrl).href; sound.onended = sound.onerror = () => { if (turn === talk.turn) setTalk(got.ok ? 'idle' : 'error') }
    await sound.play().catch(() => { if (turn === talk.turn) setTalk(got.ok ? 'idle' : 'error') })
  } catch (e) { troubled(turn, e) }
}
// Safari only plays an answer later if a sound was started by the press that sent the command.
const SILENCE = '/command/silence.wav'
function type() { talk.typing = true; paintTalk(); frame.input?.focus() }
let paintTalk = () => {}

// ---- Parts of the page ----
// A panel of the dashboard. With a page behind it, its title opens that page.
const OPENS = { climate: 'insights', studio: 'printers', energy: 'solar', home: 'devices', today: 'calendar', recent: 'security', bulbs: 'lights', watch: 'security', night: 'bed', warmth: TABS.some(t => t[0] === 'temps') ? 'temps' : 'insights' }
const panel = (name, title, sign, ...kids) => el('section', { className: `panel ${name}`, 'aria-label': title }, el('h2', {}, TABS.some(t => t[0] === OPENS[name]) ? el('button', { className: 'opens', onclick: () => go(OPENS[name]), title: `Open ${title}` }, icon(sign), titled(title), icon('chevron-right')) : [icon(sign), titled(title)]), ...kids)
const stat = (label, cls = '') => { const value = el('strong'), node = el('div', { className: `stat ${cls}` }, el('span', { textContent: label }), value); return { node, value } }
const go = (to, inner = '') => { if (to === 'map') openAt(inner); if (to === 'map3d') openIn3d(inner); page = to; room = inner; recorder?.note('page', to); history.pushState(null, '', to === 'dash' ? HOME : `#${to}${inner ? '/' + encodeURIComponent(inner) : ''}`); build() }
// The Map tab holds the floor plan and the 3D map. Settings says which, and this browser remembers the one used last.
const mapThere = () => ({ map: !!live.map?.floors.length, map3d: !!live.house }), maps = () => mapsHere(live.settings.maps, mapThere(), !!me?.is_admin)
const openTab = to => go(to === 'map' ? mapToOpen(maps(), mapThere(), isMap(page) ? page : choices.map) || 'map' : to)
// A room stays open when the map changes, if the other one has it.
const onMap = (to, id) => !!id && !!(to === 'map' ? live.map?.floors.some(f => f.rooms.some(r => r.area === id)) : live.house?.rooms.some(r => r.area === id))
function withSwitch(body) {
  const here = maps(), title = body[0].matches('h1') ? body[0] : body[0].querySelector('h1'); if (here.length < 2 || !title) return body
  title.after(picks('Which map', [['map', 'Floor plan'], ['map3d', '3D']], page, to => { if (to === page) return; choose('map', to); go(to, onMap(to, room) ? room : ''); frame.main.querySelector('.which-map [aria-pressed=true]')?.focus({ preventScroll: true }) })); title.nextSibling.classList.add('which-map'); return body
}
const temp = t => t ? `${Math.round(t.value)}${t.unit}` : 'No reading'
const kw = v => v === null || v === undefined ? 'No reading' : `${v.toFixed(1)} kW`
const tone = (node, t) => { node.dataset.tone = t }
const power = w => w === null ? 'No reading' : w >= 1000 ? `${(w / 1000).toFixed(2)} kW` : `${Math.round(w)} W`

// The widgets, and where this person put them. Home Assistant keeps it with their account.
const places = keeper(PLACED, tidyAll), made = keeper(OWN, tidyOwn), SAVING = { 'not loaded': 'Your widgets could not be loaded, so nothing was changed. Refresh the page to try again.', 'not saved': 'That was not saved. Try again.' }
let coded = []
// The sun of Home Assistant decides between day and night, also for someone who doesn't see it among the devices.
const sunHere = () => sunNow(all['sun.sun']), isNight = () => !!sunHere()?.night, layoutNow = () => layoutOf(places.now(), skin.id, isNight())
// Widgets from the custom folder and those someone made join the list before a page is drawn. A card from before there were widgets has its name in its own heading, so it is drawn once to read that.
function ownWidgets() {
  if (cards.length && Object.keys(states).length) { const had = painters; painters = []; coded.push(...cards.map((draw, i) => cardEntry(draw, i, own(draw, customHome(), () => '').map(n => n.matches?.('h2') ? n : n.querySelector?.('h2')).find(Boolean)?.textContent))); painters = had; cards = [] }
  setOwn([...coded, ...ownEntries(shared()), ...ownEntries(made.now())])
}
// What someone's own code gives: a whole panel keeps its own heading, and anything else gets the widget's name above it.
function drawOwn(w) {
  const parts = w.draw ? own(w.draw, customHome(), customFailed('A widget of your own')) : [drawParts(ownOf(w.id))], whole = parts.length === 1 && parts[0]?.matches?.('.panel') ? parts[0] : null
  const node = whole || panel(w.id, w.name, w.icon, w.draw ? el('div', { className: 'own-body' }, parts) : parts); node.classList.add(w.id, 'own-widget'); if (whole) { const body = el('div', { className: 'own-body' }, [...whole.childNodes].filter(n => n.nodeName !== 'H2')); whole.append(body) } return node
}
// Those shared with everyone are kept with the other choices for everyone, which only an administrator can change.
const shared = () => tidyOwn(live.settings.widgets, 'home') || [], ownOf = id => [...made.now() || [], ...shared()].find(w => w.id === id), placed = () => idsIn(places.now())
const keepIn = async (home, list) => home ? await saveSettings({ widgets: list || [] }) ? '' : 'not saved' : made.set(conn, list)
const ownPlace = {
  boss: () => !!me?.is_admin && !viewOnly,
  make(id) { makeWidget({ el, things: () => thingsFor(states, reg), known: id => id in states, add: async (widget, was) => {
    const home = !!was && isShared(was), list = home ? shared() : made.now() || []; if (!was && list.length >= MOST_OWN) return `You have ${MOST_OWN} widgets of your own, which is the most. Delete one first.`
    const trouble = await keepIn(home, keepOwn(list, widget, was, placed())); build(true); if (!trouble) notice(was ? `${widget.name} is changed.` : `${widget.name} is under More widgets. Press Add to put it on your dashboard.`); return SAVING[trouble] || ''
  } }, id ? ownOf(id) : null) },
  async drop(id) { const w = ownOf(id), home = isShared(id); if (!w || !await sure(home ? `Delete ${w.name}? It goes from everyone’s dashboard.` : `Delete ${w.name}? It also goes from your dashboard.`, 'Delete')) return; const trouble = await keepIn(home, dropOwn(home ? shared() : made.now(), id)); build(true); if (trouble) notice(SAVING[trouble]) },
  // It is added in its new place before it leaves the old one, so a failure on the way never loses it.
  async share(id) {
    const w = ownOf(id), was = isShared(id); if (!w) return
    if (!await sure(was ? `Stop sharing ${w.name}? It goes from everyone else’s dashboard, and stays yours.` : `Share ${w.name} with everyone who signs in here? They can then add it in Settings.`, was ? 'Stop sharing' : 'Share')) return
    const { id: _, ...widget } = w, to = was ? made.now() || [] : shared(); if (to.length >= MOST_OWN) return notice(`There is room for ${MOST_OWN} widgets there. Delete one first.`)
    const list = keepOwn(to, widget, '', placed(), was ? 'mine' : 'home'); let trouble = await keepIn(!was, list)
    if (!trouble && placed().includes(id)) trouble = await places.set(conn, swapped(places.now(), id, list.at(-1).id))
    if (!trouble) trouble = await keepIn(was, dropOwn(was ? shared() : made.now(), id))
    build(true); notice(trouble ? SAVING[trouble] : was ? `${w.name} is only yours now.` : `Everyone can now add ${w.name} in Settings, under More widgets.`)
  },
}
const widgetHere = id => id === 'today' ? todayHere(viewOnly) : id === 'ai' ? kit.plugs.some(p => p.power) : id === 'studio' ? has('printers') : id === 'energy' ? has('solar') : HERE[id]?.() ?? true
// The tabs that Quick access can open: those this home has, by their plain name, without the dashboard itself.
const quickable = () => TABS.filter(([to]) => to !== 'dash' && has(to)).map(([to, name, sign, plain]) => [to, plain || name, sign])
// How high the dashboard is. It scrolls on a phone and on a tablet standing up, as in styles.css, and then there is no limit.
const scrolls = matchMedia('(orientation: portrait), (max-width: 900px), (max-height: 560px)'), dashRoom = () => scrolls.matches || !frame.main ? null : frame.main.clientHeight - 24
// Each column with what fits in it on this screen.
function columns() { const at = shown(layoutNow(), widgetHere); return Object.fromEntries(Object.keys(at).map(p => [p, fit(p, at[p], dashRoom())])) }
const fitKey = () => JSON.stringify([scrolls.matches, columns()]); let fitted = ''
addEventListener('resize', () => { if (page === 'dash' && kit && frame.main?.isConnected && !talk.typing && fitKey() !== fitted) build(true) })
const placing = { own: ownPlace, el, icon, tabs: quickable, room: dashRoom, titled, here: widgetHere, now: () => layoutOf(places.now(), skin.id, partNow() === 'night'), sure, keep: next => keepAll(keepLayout(places.now(), skin.id, partNow() === 'night', next)), sets: {
  theme: () => name, alone: () => live.themes.list.length < 2, own: () => hasOwn(places.now(), skin.id), setOwn: on => keepAll(setTheme(places.now(), skin.id, on)), night: () => hasNight(places.now(), skin.id), setNight: on => { part = on ? 'night' : null; keepAll(setNight(places.now(), skin.id, on)) },
  part: () => partNow(), show: now => { part = now; build(true) }, sun: sunHere, flip: (words, on, press, off) => { const t = toggle(words, press); t.paint(on); t.node.disabled = !!off; return t.node } } }
// Which of day and night is arranged in Settings: the one it is now, until someone presses the other.
let part = null
const partNow = () => placing.sets.night() ? part ?? (isNight() ? 'night' : 'day') : 'day'
function keepAll(next) { places.set(conn, next).then(trouble => { if (!trouble) return; build(true); notice(trouble === 'not loaded' ? 'Your dashboard could not be loaded, so nothing was changed. Refresh the page to try again.' : 'That was not saved. Try again.') }); build(true) }
function toPlacing() { setFold('widgets', true); go('settings'); document.getElementById('widgets')?.scrollIntoView() }

function dashPage() {
  const tile = (name, sign, to) => { const value = el('strong'), node = el('button', { className: 'tile', onclick: () => go(to) }, icon(sign), el('span', {}, el('small', { textContent: name }), value)); return { node, set(v, t = '') { say(value, v); tone(node, t) } } }
  const lights = tile('Lights', 'lightbulb', 'lights'), climate = tile('Climate', 'thermometer', 'insights'), doors = tile('Doors', 'lock', 'security'), cams = tile('Cameras', 'cctv', 'security'), house = art('house', 'Drawing of a house')
  painters.push(() => {
    const l = h.lightsNow(kit, states), c = h.climateNow(kit, states, reg.unit), k = h.locksNow(kit, states), d = h.doorsNow(kit, states), v = h.camerasNow(kit, states)
    lights.set(!l.known ? 'No reading' : l.on ? `${l.on} on` : 'All off', l.on ? 'on' : ''); house.classList.toggle('dark', l.known > 0 && !l.on)
    climate.set(!c ? 'No reading' : c.kind === 'rooms' ? `${temp(c.temp)} inside` : `${modeWords(c.mode)}${c.temp ? `, ${temp(c.temp)}` : ''}`)
    const open = k.open.length + d.open.length; doors.set(!k.known && !d.known ? 'No reading' : k.open.length ? 'Unlocked' : open ? `${open} open` : k.known < k.count || d.known < d.count ? 'Check sensors' : k.count ? 'Locked' : 'Closed', open ? 'warn' : k.known < k.count || d.known < d.count ? 'warn' : 'ok')
    cams.set(!v.count ? 'None found' : v.up === v.count ? `${v.count} online` : `${v.up} of ${v.count} online`, v.up < v.count ? 'warn' : '')
  })

  const sky = el('div', { className: 'sky' }), degrees = el('strong'), words = el('p'), air = el('p', { className: 'soft' }); let drawn = ''
  painters.push(() => {
    const w = h.weatherNow(kit, states, reg.unit)
    say(degrees, w?.temp ? temp(w.temp) : '–'); say(words, w ? w.words : 'No weather report'); sceneNow(); say(air, w ? [w.outside && `${temp(w.outside)} at your sensor`, w.humidity !== null && `${Math.round(w.humidity)}% humidity`, w.wind && `wind ${w.wind.replace(' ', '\u00a0')}`].filter(Boolean).join(', ') : 'Add a weather integration in Home Assistant.')
    const key = w ? w.icon : ''; if (key !== drawn) { drawn = key; sky.replaceChildren(...key ? [icon(key)] : []); sky.dataset.sky = key }
  })

  const lockName = el('span', { textContent: 'Door lock' }), lockIs = el('strong'), motionWhere = el('span', { textContent: 'Last motion' }), motionIs = el('strong')
  painters.push(() => {
    const k = h.locksNow(kit, states); say(lockIs, !k.count ? 'None found' : !k.known ? 'Not responding' : k.open.length ? m.describe(k.open.length ? states[k.open[0]] : null) : 'Locked'); tone(lockIs, k.open.length || k.count && !k.known ? 'warn' : k.count ? 'ok' : '')
    const last = dash.motionNow(dash.buildMotion(states, reg), moved, states).recent[0]; say(motionWhere, last ? last.name : 'Motion'); say(motionIs, last ? last.on ? 'Now' : dash.ago(last.at) : 'Quiet')
  })
  const home = panel('home', 'Home & Security', 'house', house, el('div', { className: 'tiles' }, houseSwitch(lightsUi), lights.node, climate.node, doors.node, cams.node))
  const inPanel = { weather: () => [sky, degrees, words, air], today: () => [todayCard(forCalendar, 3)], climate: () => [air3], ai: () => [plugs], studio: () => [prints], recent: () => [motion],
    quick: () => [el('div', { className: `quicks of-${quick.length}` }, quick.map(([to, name, sign]) => el('button', { onclick: () => openTab(to) }, icon(sign), el('span', { textContent: name }))))],
    energy: () => [el('div', { className: 'power' }, chart.node, el('div', { className: 'figures' }, el('div', {}, icon('solar-panel'), made.node), el('div', {}, icon('house'), used.node)))],
    security: () => [el('button', { className: 'pair', onclick: () => go('security') }, el('span', {}, art('doorlock'), lockName, lockIs), el('span', {}, art('camera'), motionWhere, motionIs))] }

  // The middle.
  const globe = el('canvas', { className: 'globe', 'aria-hidden': 'true' }), strip = el('canvas', { className: 'wave', 'aria-hidden': 'true' }), said = el('p', { className: 'said' }), reply = el('p', { className: 'reply', role: 'status' }), alerts = el('div', { className: 'alerts' })
  const keys = el('button', { className: 'btn go big', onclick: () => talk.state === 'idle' || talk.state === 'error' ? type() : stopTalk() }, icon('keyboard'), el('span', { textContent: 'Type a command' }))
  const input = frame.input = el('input', { type: 'text', maxLength: 300, autocomplete: 'off', placeholder: 'Which lights are on?', 'aria-label': 'Command', onkeydown: e => { if (e.key === 'Escape') { talk.typing = false; paintTalk(); keys.focus() } } })
  const form = el('form', { className: 'typing', onsubmit: e => { e.preventDefault(); const t = input.value.trim(); if (!t || !['idle', 'error'].includes(talk.state)) return; if (!online) return notice('Not connected to Home Assistant.'); input.value = ''; sound.src = SILENCE; sound.play().catch(() => {}); answer(t) } }, input, el('button', { className: 'btn go', 'aria-label': 'Send' }, icon('send-horizontal')), el('button', { type: 'button', className: 'btn', 'aria-label': 'Close typing', onclick: () => { talk.typing = false; paintTalk() } }, icon('x')))
  const row = el('div', { className: 'speak' }, keys)
  paintTalk = () => {
    if (!keys.isConnected && page !== 'dash') return
    const s = talk.state, busy = !['idle', 'error'].includes(s)
    say(said, talk.said ? `“${talk.said}”` : ''); say(reply, talk.reply || LINES[s] || (talk.said ? '' : h.greeting(me?.name))); reply.classList.toggle('long', reply.textContent.length > 90); tone(reply, s === 'error' ? 'warn' : '')
    say(keys.lastChild, busy ? 'Cancel' : 'Type a command')
    form.hidden = !talk.typing; row.hidden = !form.hidden && !busy
  }
  let had = ''
  painters.push(() => { const list = h.attention(kit, states).slice(0, 2), key = JSON.stringify(list); if (key === had) return; had = key; alerts.replaceChildren(...list.map(a => el('button', { textContent: a.text, onclick: () => go(a.go) }))) })
  const open = quickable(), quick = quickTabs(layoutNow(), id => open.some(t => t[0] === id)).map(id => open.find(t => t[0] === id))
  const arrange = el('button', { type: 'button', className: 'arrange-me', onclick: toPlacing, 'aria-label': 'Choose and place the widgets' }, icon('layout-grid'), el('span', { textContent: 'Widgets' }))
  queueMicrotask(() => { core = skin.drawCore(globe); wave = skin.drawWave(strip); sceneNow(); core.calm(choices.calm); wave.calm(choices.calm); core.set(online ? talk.state : 'off'); wave.set(talk.state) })

  // The air, the plugs, the printers and the sun. What this home doesn't have is left out, and recent motion fills a short column.
  const inside = stat('Inside'), outside = stat('Outside'), damp = stat('Humidity'), air3 = el('div', { className: 'three' }, el('div', {}, icon('thermometer'), inside.node), el('div', {}, icon('cloud-sun'), outside.node), el('div', {}, icon('gauge'), damp.node))
  painters.push(() => { const a = h.airNow(kit, states, reg.unit); say(inside.value, a.inside ? temp(a.inside) : '–'); say(outside.value, a.outside ? temp(a.outside) : '–'); say(damp.value, a.damp === null ? '–' : `${Math.round(a.damp)}%`) })
  const plugs = el('div', { className: 'machines' })
  painters.push(() => {
    const list = h.plugsNow(kit, states).slice(0, 4), key = JSON.stringify(list); if (key === plugs.dataset.key) return; plugs.dataset.key = key
    plugs.replaceChildren(...list.map(p => { const is = el('strong', { textContent: p.on === null ? 'Not responding' : p.on ? power(p.w) : 'Off' }); tone(is, p.on === null ? 'warn' : p.on ? 'ok' : ''); return el('div', {}, skin.art?.('plug') || icon('plug'), el('span', { textContent: p.name, title: p.name }), is) }))
  })
  const motion = el('ul', { className: 'motions' }); let motions = ''
  painters.push(() => { const rows = dash.motionNow(dash.buildMotion(states, reg), moved, states).recent.slice(0, 5).map(r => [r.name, r.on ? 'Now' : dash.ago(r.at)]), key = JSON.stringify(rows); if (key === motions) return; motions = key; motion.replaceChildren(...rows.length ? rows.map(([n, w]) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: n })), el('strong', { textContent: w }))) : [el('li', { className: 'soft', textContent: 'No motion in the last 15 minutes.' })]) })

  const prints = el('div', { className: 'prints' }); let printers = ''
  const bars = new Map()
  painters.push(() => {
    const list = h.printersNow(kit, states), key = list.map(p => p.id).join(); if (key !== printers || !prints.childNodes.length) {
      printers = key; bars.clear(); prints.replaceChildren(...list.length ? list.slice(0, 4).map(p => { const fill = el('i'), pct = el('em'), is = el('small'); bars.set(p.id, { fill, pct, is }); return el('button', { onclick: () => go('printers') }, art('printer'), el('span', {}, el('b', { textContent: p.name.replace(/\s*-?\s*3d printer/i, '') || p.model }), is), el('span', { className: 'track' }, fill), pct) }) : [el('p', { className: 'soft', textContent: 'No Bambu Lab printers in Home Assistant.' })]) }
    for (const p of list) { const b = bars.get(p.id); if (!b) continue; const on = p.active && p.progress !== null; b.fill.style.width = on ? `${p.progress}%` : '0'; say(b.pct, on ? `${Math.round(p.progress)}%` : ''); say(b.is, p.active && p.left ? `${p.status}, ${m.duration(p.left)} left` : p.status) }
  })

  const made = stat('Solar'), used = stat('Home use'), chart = areaChart({ label: 'Solar power today', show: kw, empty: kit.solar ? 'No solar readings yet today.' : 'No Enphase solar in Home Assistant.' })
  let line = null
  painters.push(() => { const e = h.energyNow(kit, states); say(made.value, kw(e?.made)); say(used.value, kw(e?.home)); if (line !== solarLine) { line = solarLine; chart.draw(solarLine) } })
  // Each widget where this person put it, or in its usual place.
  const fits = columns(), long = Object.keys(fits).filter(p => fits[p].out.length), col = place => `col ${place}${fits[place].small ? ' small' : ''}`; fitted = fitKey(); drawnDark = isNight()
  const list = place => fits[place].ids.map(id => { const w = WIDGETS.find(w => w.id === id), node = w.own ? drawOwn(w) : panel(id, w.name, w.icon, ...[(inPanel[id] || DRAW[id])()].flat()); node.style.setProperty('--tall', `${tallOf(id)[+fits[place].small]}px`); return node })
  const noRoom = long.length ? el('button', { type: 'button', className: 'no-room', onclick: toPlacing, textContent: `Too long for this screen: ${long.map((p, i) => `${p === 'middle' ? p : p + ' side'} (${fits[p].out.length}${i ? '' : fits[p].out.length === 1 ? ' widget' : ' widgets'} not shown)`).join(', ')}` }) : ''
  const left = el('div', { className: col('left') }, home, list('left')), right = el('div', { className: col('right') }, list('right'))
  const middle = el('div', { className: col('middle') }, el('div', { className: 'stage' }, globe, alerts, noRoom, arrange), el('div', { className: 'voice' }, el('h1', { textContent: skin.heading || name }), said, reply, strip, row, form), list('middle'))
  return [el('div', { className: 'deck' }, left, middle, right)]
}

// How a thermostat is set, such as Heat/cool.
const modeWords = mode => { const words = mode === 'heat_cool' ? 'heat/cool' : mode.replaceAll('_', ' '); return words.charAt(0).toUpperCase() + words.slice(1) }

// ---- The other pages ----
// A skin can put a picture beside the title of a page.
const signOf = title => { const sign = skin.art?.(title); sign?.classList.add('sign'); return sign || null }
const sheet = (title, note, ...kids) => [el('div', { className: 'sheet' }, el('header', {}, signOf(title), el('div', {}, el('h1', {}, titled(title))), el('button', { className: 'btn', onclick: () => go('dash') }, icon('x'), el('span', { textContent: 'Close' }))), note ? el('p', { className: 'soft under-title', textContent: note }) : null, ...kids)]
// What lightsview.js borrows, for the Lights page, a room on the Devices page and the switch for the whole house.
const lightsUi = { el, say, toggle, deviceRow, sure, notice, send, onPaint: f => painters.push(f), build: () => build(true), states: () => states, reg: () => reg, rooms: () => kit.lights.rooms, now: () => h.lightsNow(kit, states), conn: () => conn, viewOnly: () => viewOnly }
const lightsPage = () => sheet('Lights', '', drawLights(lightsUi))

// A lock, large enough to press from across a tablet. Unlocking always asks.
function lockRow(id) {
  const is = el('strong'), sign = el('span', { className: 'lock-sign' }), press = el('button', { type: 'button', className: 'btn big' }), note = el('small'), row = el('li', { className: 'lock-row' }, sign, el('span', {}, el('b', { textContent: m.nameOf(states[id]) }), is, note), press); let had = '', next = null
  press.onclick = () => next && control(id, next, next.service)
  painters.push(() => {
    const s = states[id], down = m.isDown(s), locked = s?.state === 'locked', key = `${s?.state}`; if (key !== had) { had = key; sign.replaceChildren(icon(locked ? 'lock' : 'lock-open')) }
    say(is, down ? 'Not responding' : m.describe(s)); tone(is, locked ? 'ok' : 'warn'); const more = down ? '' : m.detail(s) || ''; say(note, more === is.textContent ? '' : more)
    next = down ? null : m.controlsFor(s).find(c => c.kind === 'button' && !c.off) || null; press.hidden = viewOnly || !next; if (next) say(press, next.label); press.disabled = ['locking', 'unlocking'].includes(s?.state); press.classList.toggle('go', next?.service === 'lock')
  })
  return row
}
function securityPage() {
  const recent = el('ul'); let had = ''
  painters.push(() => { const now = dash.motionNow(dash.buildMotion(states, reg), moved, states), rows = now.recent.map(r => [r.name, `${r.what}, ${r.on ? 'now' : dash.ago(r.at)}`]), key = JSON.stringify(rows); if (key === had) return; had = key; recent.replaceChildren(...rows.length ? rows.map(([n, w]) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: n })), el('strong', { textContent: w }))) : [el('li', { className: 'soft', textContent: 'No motion in the last 15 minutes.' })]) })
  return sheet('Security', 'These are sensor readings, not a promise that everything is closed.', el('div', { className: 'cards' }, card('Locks', el('ul', {}, kit.locks.length ? kit.locks.map(lockRow) : el('li', { className: 'soft', textContent: 'No locks in Home Assistant.' }))), card('Doors', el('ul', {}, kit.doors.length ? kit.doors.map(reading) : el('li', { className: 'soft', textContent: 'No door sensors in Home Assistant.' }))), card('Motion in the last 15 minutes', recent)),
    kit.cameras.length ? el('div', { className: 'cams' }, kit.cameras.map(cameraView)) : el('p', { className: 'soft', textContent: viewOnly ? 'No cameras are shown to view-only people. An administrator chooses them under People.' : 'No cameras in Home Assistant.' }))
}

function automationsPage() {
  return sheet('Automations', 'Automations are written in Home Assistant. Here you can see when each last ran and switch it on or off.', el('div', { className: 'cards one' }, card('In Home Assistant', el('ul', {}, kit.automations.length ? kit.automations.map(id => {
    const name = m.nameOf(states[id]), note = el('small'), t = toggle(name, () => states[id].state === 'on' ? send(id, 'automation', 'turn_off', {}, `Turn off “${name}”? It will not run until it is turned on again.`) : send(id, 'automation', 'turn_on'))
    painters.push(() => { const s = states[id]; if (!s) return; const last = s.attributes.last_triggered; say(note, m.isDown(s) ? 'Not working, check it in Home Assistant' : last ? `Last ran ${m.clock(new Date(last))}` : 'Has not run yet'); t.paint(s.state === 'on', m.isDown(s)) })
    return el('li', { className: 'row' }, el('span', {}, el('b', { textContent: name }), note), el('div', { className: 'acts' }, t.node))
  }) : el('li', { className: 'soft', textContent: 'No automations yet. Make one in Home Assistant under Settings, Automations.' })))))
}

function insightsPage() {
  const solar = areaChart({ label: 'Solar power today', show: kw, empty: 'No solar readings yet today.' }), week = el('div', {}, el('p', { className: 'soft', textContent: 'Loading' })), plugs = el('div'), rooms = el('ul'), sum = el('p', { className: 'soft' })
  let line = null
  painters.push(() => {
    if (line !== solarLine) { line = solarLine; solar.draw(line); say(sum, line.length > 1 ? `${sun.lineEnergy(line).toFixed(1)} kWh so far today` : '') }
    const rows = h.plugsNow(kit, states).map(p => ({ name: p.name, v: p.on === false ? 0 : p.w })), key = JSON.stringify(rows); if (plugs.dataset.key !== key) { plugs.dataset.key = key; plugs.replaceChildren(rows.length ? barList(rows, power) : el('p', { className: 'soft', textContent: 'No metered plugs.' })) }
    const temps = kit.temps.rooms.flatMap(r => r.items.filter(i => m.domainOf(i.id) !== 'weather').map(i => { const t = i.damp ? null : readTemp(states[i.id], reg.unit), d = readHumidity(states[i.humidity || (i.damp ? i.id : '')]); return [r.items.length > 1 && r.name !== i.name ? `${r.name}, ${i.name}` : r.name, [t && showTemp(t), d !== null && showHumidity(d)].filter(Boolean).join(', ') || 'No reading'] })), tkey = JSON.stringify(temps)
    if (rooms.dataset.key !== tkey) { rooms.dataset.key = tkey; rooms.replaceChildren(...temps.map(([n, v]) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: n })), el('strong', { textContent: v })))) }
  })
  if (kit.solar) loadWeek().then(bars => week.replaceChildren(barList(bars, v => `${v.toFixed(1)} kWh`)), () => week.replaceChildren(el('p', { className: 'soft', textContent: 'The recorded days could not be loaded.' }))); else week.replaceChildren(el('p', { className: 'soft', textContent: 'No solar in Home Assistant.' }))
  // Cards that belong together stand in one column, so a short card leaves no gap above the next.
  const stack = (...cards) => el('div', { className: 'stack' }, cards)
  return sheet('Insights', '', el('div', { className: 'cards wide' }, kit.solar || kit.plugs.length ? stack(kit.solar ? card('Solar today', solar.node, sum) : null, kit.plugs.length ? card('Power at the plugs now', plugs) : null) : null, kit.solar ? card('Solar, last 7 days', week) : null, card('Rooms', rooms)))
}
async function loadWeek() {
  const now = new Date(), start = +new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6), span = { by: 'week', start, end: period('day', +now).end }, wanted = sun.energyRequests(span, kit.solar.inverters, now), data = {}
  await Promise.all(Object.entries(wanted).map(async ([k, q]) => { data[k] = await conn.sendMessagePromise(q) }))
  return sun.energyBars('day', span, data).bars.map(b => ({ name: new Date(b.start).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }), v: b.v }))
}

function devicesPage() {
  const groups = byFloor(kit.rooms, reg), flat = groups.flatMap(g => g.rooms), now = flat.find(r => (r.id || 'none') === room) || flat[0]
  if (!now) return sheet('Devices', '', el('p', { textContent: 'Home Assistant has no devices to show yet.' }))
  const list = el('nav', { className: 'rooms', 'aria-label': 'Rooms' }, groups.map(g => [g.name ? el('h3', { textContent: g.name }) : null, g.rooms.map(r => { const note = el('small'); painters.push(() => say(note, m.roomSummary(r, states))); return el('button', { 'aria-current': r === now ? 'true' : null, onclick: () => go('devices', r.id || 'none') }, el('b', { textContent: r.name }), note) })]))
  const part = (title, ids, draw) => ids.length ? card(title, el('ul', {}, ids.map(draw))) : null, acts = now.controls.filter(id => !['button', 'input_button', 'script'].includes(m.domainOf(id))), presses = now.controls.filter(id => !acts.includes(id)), stationOf = id => kit.stations.find(s => s.plug?.id === id)
  const plugRow = id => { const row = reading(id), s = stationOf(id), sw = s ? plugSwitch(s) : id === kit.fridge?.plug ? fridgeSwitch() : null; if (sw) row.append(sw); return row }
  return sheet('Devices', '', el('div', { className: 'split' }, list, el('div', { className: 'cards' }, now.cameras.map(cameraView), roomDevices(lightsUi, now, cardOf(acts, now.id, kit.lights)) || part(now.name, acts, id => deviceRow(id, now.name, '', m.withColors)), roomScenes(lightsUi, now, viewOnly ? [] : now.scenes), part('Plugs', now.plugs, plugRow), part('Buttons', viewOnly ? [] : presses, id => deviceRow(id, now.name)), part('Readings', now.readings, reading))))
}
const fridgeRoom = () => kit.fridge && kit.rooms.find(r => r.plugs.includes(kit.fridge.plug))?.id
function fridgeSwitch() {
  const { fridge } = kit, alert = states[fridge.alert], t = toggle('Power to the refrigerator', () => states[fridge.plug]?.state === 'on' ? control(fridge.plug, { domain: 'switch', label: 'Turn off', confirm: `Turn off power to the refrigerator? Food can spoil. ${alert?.state === 'on' ? `The automation “${m.nameOf(alert)}” is on in Home Assistant and may turn it back on.` : 'Nothing will turn it back on by itself.'}` }, 'turn_off') : control(fridge.plug, { domain: 'switch' }, 'turn_on'))
  painters.push(() => { const s = states[fridge.plug]; t.paint(s?.state === 'on', m.isDown(s)) }); return t.node
}

// A room beside the map.
function roomView(r) {
  const temps = kit.temps.rooms.find(x => x.id === r.id)?.items || [], sum = el('p', { className: 'soft' }), bulbs = r.controls.filter(id => m.isLight(r, id)), others = r.controls.filter(id => !bulbs.includes(id)), used = new Set(temps.flatMap(t => [t.id, t.humidity])), left = r.readings.filter(id => !used.has(id))
  painters.push(() => say(sum, [...temps.filter(t => !t.damp).map(t => { const v = readTemp(states[t.id], reg.unit); return v && showTemp(v) }), m.roomSummary(r, states)].filter(Boolean).join(', ')))
  const part = (title, ids, draw) => ids.length ? card(title, el('ul', {}, ids.map(draw))) : null, stations = kit.stations.filter(s => s.printers.some(p => reg.devices.find(d => d.id === p.id)?.area_id === r.id))
  return el('div', { className: 'one-room' }, el('h2', { textContent: r.name }), sum, skin.extras && r.id && r.id === fridgeRoom() ? fridgeCard(fridgeSwitch()) : null, r.cameras.map(cameraView), stations.length ? card('Printer power', el('ul', {}, stations.filter(s => s.plug).map(s => { const row = reading(s.plug.id); row.append(plugSwitch(s)); return row })), el('button', { className: 'btn', textContent: 'Open Bambu Lab', onclick: () => go('printers') })) : null,
    part('Lights', bulbs, id => deviceRow(id, r.name, '', m.withColors)), part('Other devices', others, id => deviceRow(id, r.name)), roomScenes(lightsUi, r, viewOnly ? [] : r.scenes), left.length ? part('Readings', left, reading) : null, extra(r.more, 'More readings'))
}
const stationPage = () => mapPage({ rooms: live.rooms, roomView, forget: n => { painters.length = n }, marked: () => painters.length, open: go, address: area => { room = area || ''; shape = outline(); skin.at?.(page, roomName()); history.replaceState(null, '', area ? `#map/${encodeURIComponent(area)}` : '#map') } })

// The home in 3D. The page is the same in every look; house3dscene.js dresses it.
const in3d = () => house3dPage({
  el, say, look: skin.id === 'galaxy' ? document.documentElement.dataset.side : skin.id, btn: 'btn', top: 'station-top', title: el('h1', {}, titled('3D Map')), send: control, notice, ask: (words, yes) => sure(words, yes), build: () => build(true), paint: () => paint(), open: go, rooms: live.rooms, roomView, leftCameras, calm: () => choices.calm,
  states: () => states, reg: () => reg, kit: () => kit, map: () => live.map, admin: () => me?.is_admin === true, viewOnly: () => viewOnly, onPaint: f => painters.push(f), marked: () => painters.length, forget: n => { painters.length = n },
  house: () => live.house, keep: h => { live.house = h }, reload: load3d, post: (act, body) => post(auth, `/house/${act}`, body), note: name => recorder?.note('room', name), address: area => { room = area || ''; shape = outline(); skin.at?.(page, roomName()); history.replaceState(null, '', area ? `#map3d/${encodeURIComponent(area)}` : '#map3d') },
})
async function load3d() { try { live.house = (await post(auth, '/house/read')).house } catch { live.house = undefined } }

function integrationsPage() {
  const box = el('div', { className: 'cards one' }, el('p', { className: 'soft', textContent: 'Loading' }))
  if (!me?.is_admin) box.replaceChildren(el('p', { textContent: 'Home Assistant shows its integrations to administrators only.' }))
  else conn.sendMessagePromise({ type: 'config_entries/get' }).then(list => {
    const bad = e => !['loaded', 'not_loaded'].includes(e.state) || e.state === 'not_loaded' && !e.disabled_by, words = e => e.disabled_by ? 'Turned off' : { loaded: 'Working', setup_retry: 'Can’t connect, trying again', setup_error: 'Setup failed', migration_error: 'Update failed', setup_in_progress: 'Starting', not_loaded: 'Not running' }[e.state] || 'Failed'
    const rows = list.filter(e => e.source !== 'ignore').sort((a, b) => bad(b) - bad(a) || a.domain.localeCompare(b.domain) || a.title.localeCompare(b.title)), wrong = rows.filter(bad).length
    box.replaceChildren(card(wrong ? `${wrong} of ${rows.length} need a look` : `All ${rows.length} are working`, el('ul', { className: 'two' }, rows.map(e => { const is = el('strong', { textContent: words(e) }); tone(is, bad(e) ? 'warn' : e.disabled_by ? '' : 'ok'); return el('li', { className: 'row' }, el('span', {}, el('b', { textContent: e.title }), el('small', { textContent: e.domain.replaceAll('_', ' ') })), is) }))))
  }, () => box.replaceChildren(el('p', { textContent: 'The list could not be loaded.' })))
  return sheet('Integrations', 'What Home Assistant is connected to. Add or repair one in Home Assistant itself.', box)
}

const mySettings = () => settingsPage(sheet, { choices, choose, placing, pipelines, pipeNow, newTalk: () => { talk.conversation = null }, signOut })
async function signOut() { recorder?.note('out', 'out'); recorder?.report(true); sessionStorage.removeItem('visit'); try { await auth.revoke() } catch { /* the login is dropped here either way */ } forget(); location.replace(HOME) }

// Tabs from the custom folder, which Lanternbeam, the first look, shows, and widgets, which every look shows.
const customHome = () => homeFor({ el, row: id => deviceRow(id), readings: ids => el('ul', {}, ids.map(reading)), painters: { push: f => painters.push(f) }, states: () => states, reg: () => reg, send: control, controls: () => !viewOnly })
const customFailed = what => () => el('p', { className: 'hint', textContent: `${what} has a mistake in it and could not be shown. The browser’s console says what it is.` })
function addOwn(mine) {
  cards = cardsOf(mine); coded = widgetsOf(mine); if (!skin.own) return
  for (const t of tabsOf(mine)) { const id = 'custom-' + t.id; if (PAGES[id]) continue; PAGES[id] = () => [el('div', { className: 'sheet own' }, own(t.draw, customHome(), customFailed('This tab')))]; TABS.splice(TABS.findIndex(x => x[0] === 'people'), 0, [id, t.name, 'own']) }
  page = where()
}

// ---- Drawing ----
const PAGES = { dash: dashPage, lights: lightsPage, security: securityPage, map: () => withSwitch(stationPage()), map3d: () => withSwitch(in3d()), solar: () => solarPage(sheet), printers: () => printersPage(sheet), people: () => peoplePage(sheet), automations: automationsPage, insights: insightsPage, bed: () => sleepPage(sheet), temps: () => tempsPage(sheet, kit.fridge ? fridgeCard(fridgeSwitch()) : null), devices: devicesPage, integrations: integrationsPage, settings: mySettings, calendar: () => sheet('Calendar', '', el('section', { className: 'panel' }, calendarPage(forCalendar))) }
// A map that Settings turned off, or that isn't there, gives way to the other one. Until the floor plan has arrived, nobody knows yet.
function rightMap() {
  const here = maps(), soon = allows(live.settings.maps, 'map') && live.map === undefined && !live.mapFailed; if (here.includes(page) || page === 'map' && soon) return
  const to = here[0] || soon && 'map'; if (!to) { page = 'dash'; return }
  if (!onMap(to, room)) room = ''; page = to; if (to === 'map') openAt(room); else openIn3d(room); history.replaceState(null, '', `#${to}${room ? '/' + encodeURIComponent(room) : ''}`)
}
// A page for equipment shows once Home Assistant has it, the map once there is one, and People to administrators.
const has = to => isMap(to) ? maps().length > 0 : to === 'people' ? !!me?.is_admin : to === 'calendar' ? calendarHere(viewOnly) : to === 'lights' ? kit.lights.rooms.length > 0 : to === 'solar' ? !!kit.solar : to === 'printers' ? kit.printers.length > 0 : to === 'bed' ? kit.beds.length > 0 : true
function shell() {
  frame.home = el('small'); frame.clock = el('time'); frame.link = el('span', { className: 'link', role: 'status' }); frame.main = el('main')
  frame.tabs = TABS.map(([to, name, sign, plain]) => el('button', { onclick: () => openTab(to), 'aria-label': plain && plain !== name ? `${name}, ${plain}` : null }, icon(sign), plain ? el('span', {}, el('span', { textContent: name }), el('small', { textContent: plain })) : el('span', { textContent: name })))
  app.replaceChildren(el('header', { className: 'top' }, el('a', { href: HOME, className: 'brand', onclick: e => { e.preventDefault(); go('dash') } }, el('img', { src: '/custom/logo.svg', alt: '', width: 40, height: 40 }), el('span', {}, el('b', { textContent: brand() }), frame.home)), frame.links = skin.own ? el('nav', { className: 'links', 'aria-label': 'Links' }) : '', el('div', { className: 'status' }, frame.clock, el('span', { className: 'now' }, frame.link, el('small', { textContent: `Version ${running}` }), updateBadge({ el, open: () => go('settings') }, 'Update')))), frame.main, el('nav', { className: 'dock', 'aria-label': 'Pages' }, frame.tabs)); keepTitles(app.firstChild); showLogo(); tick()
}
const outline = () => [page, room, viewOnly, !!live.map?.floors.length, !!live.house, Object.keys(states).length].join('|')
function build(keep = false) {
  const top = frame.main.scrollTop, down = scrollY; if (page !== 'dash') { core?.show(false); if (talk.state !== 'idle') stopTalk(); core = wave = null; paintTalk = () => {} } else core?.show(false)
  header(); kit = { ...h.survey(states, reg, live.settings), ...equipment(states, reg, live.settings) }; if (Object.keys(states).length || page === 'calendar') { if (isMap(page)) rightMap(); else if (!has(page)) page = 'dash' } shape = outline(); painters = []; ownWidgets(); const body = PAGES[page](); frame.main.replaceChildren(...body); frame.main.className = page; leftCameras()
  TABS.forEach(([to], i) => { frame.tabs[i].hidden = !has(to); frame.tabs[i].setAttribute('aria-current', String(to === (page === 'map3d' ? 'map' : page))) }); for (const now of app.querySelectorAll('.dock [aria-current=true], .rooms [aria-current=true]')) { const row = now.parentElement; row.scrollLeft = now.offsetLeft - row.offsetLeft - (row.clientWidth - now.offsetWidth) / 2 } skin.at?.(page, roomName()); paint(); paintTalk(); if (keep) { frame.main.scrollTop = top; scrollTo(0, down) } else { frame.main.scrollTop = 0; scrollTo(0, 0) }
}
// A painter may add painters of its own while it runs, so only those that were there are run.
const paint = () => { for (const p of [...painters]) p(); tickCameras() }
function refresh() { states = ahead(all, pressed); if (viewOnly) [states, reg] = withoutHidden(states, allReg, live.allowed === undefined ? [] : live.allowed === false ? [] : live.allowed); else reg = allReg; outline() === shape && !turned() ? paint() : build(true) }
// The sun rose or set, and this person has other widgets then. Someone who is typing finishes first.
let drawnDark = false
const turned = () => page === 'dash' && !talk.typing && hasNight(places.now(), skin.id) && isNight() !== drawnDark
function tick() { if (frame.clock) say(frame.clock, new Date().toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) }
function setOnline(yes) { online = yes; say(frame.link, yes ? 'Live' : 'Reconnecting'); tone(frame.link, yes ? 'ok' : 'warn'); document.body.classList.toggle('stale', !yes); if (talk.state === 'idle') core?.set(yes ? 'idle' : 'off') }

function signInPage(message = '') {
  let flow = null, first = null
  const field = (label, props) => { const input = el('input', { required: true, autocapitalize: 'none', spellcheck: false, ...props }); return { input, box: el('label', {}, el('span', { textContent: label }), input) } }
  const user = field('Username', { type: 'text', name: 'username', autocomplete: 'username' }), pass = field('Password', { type: 'password', name: 'password', autocomplete: 'current-password' }), code = field('Two-step code', { type: 'text', name: 'code', autocomplete: 'one-time-code', inputmode: 'numeric' }), error = el('p', { className: 'error', role: 'alert', textContent: message }), press = el('button', { className: 'btn go big', textContent: 'Sign in' }), fields = el('div', {}, user.box, pass.box), globe = el('canvas', { className: 'globe', 'aria-hidden': 'true' })
  const submit = async e => {
    e.preventDefault(); if (press.disabled) return
    press.disabled = true; say(press, 'Signing in'); say(error, ''); if (!flow) first = { username: user.input.value, password: pass.input.value }
    // Some codes have to go with the name and password, see src/worker.mjs. They are dropped as soon as the sign-in ends.
    const answer = await signIn(flow ? { ...first, flow, code: code.input.value } : first); if (answer.done) return location.reload()
    press.disabled = false; say(press, 'Sign in'); say(error, answer.error || '')
    if (answer.flow && !flow) { flow = answer.flow; if (!answer.whole) first = null; pass.input.value = ''; fields.replaceChildren(code.box) } else if (answer.restart) { flow = first = null; fields.replaceChildren(user.box, pass.box) }
    const next = flow ? code.input : pass.input; next.value = ''; next.focus()
  }
  document.body.classList.remove('stale'); app.replaceChildren(el('div', { className: 'signin' }, globe, el('form', { onsubmit: submit }, el('h1', { textContent: brand() }), el('p', { textContent: 'Sign in with your Home Assistant username and password.' }), lookButtons(el, skin.id, looks), skin.signInMore?.(picks), fields, error, press, el('p', { className: 'soft', textContent: 'Visits and the pages opened here are recorded for the administrator.' })))); core = skin.drawCore(globe); core.calm(choices.calm); core.set('idle'); core.home?.({ night: new Date().getHours() < 7 || new Date().getHours() > 18, icon: '', share: .6 })
}

// ---- Following Home Assistant ----
async function registries() {
  const [config, areas, devices, entities, floors] = await Promise.all([conn.sendMessagePromise({ type: 'get_config' }).catch(() => null), ...['area', 'device', 'entity', 'floor'].map(k => conn.sendMessagePromise({ type: `config/${k}_registry/list` }))])
  title = config?.location_name || ''; allReg = reg = { areas, devices, entities, floors, unit: config?.unit_system?.temperature }
}
async function whoAmI() { me = await conn.sendMessagePromise({ type: 'auth/current_user' }); const was = viewOnly; viewOnly = !me.is_admin && await conn.sendMessagePromise(accessCheck).then(() => false, e => isRefusal(e) || was) }
async function loadPipelines() { try { const r = await conn.sendMessagePromise({ type: 'assist_pipeline/pipeline/list' }); pipelines = { list: r.pipelines, preferred: r.preferred_pipeline } } catch { pipelines = null } }
async function loadAllowed() { try { live.allowed = (await post(auth, '/cameras/read')).cameras } catch { live.allowed ??= false } }
async function loadMap() {
  try { live.map = (await post(auth, '/map/read')).map; live.mapFailed = false } catch { live.mapFailed = true }
  if (kit) build(true)
}
const header = () => { document.title = live.settings.name || 'Lanternbeam'; say(frame.home, live.settings.name || title); if (skin.own) frame.links.replaceChildren(...live.settings.links.map(l => el('a', { href: l.url, textContent: l.name, rel: 'noreferrer', onclick: () => { recorder?.note('link', l.name); recorder?.report(true) } }))) }
// The record of visits, shared by all looks. If it can't be reached, the page works the same.
function record() {
  const box = sessionStorage, signedIn = box.getItem('just-signed-in') === '1'; box.removeItem('just-signed-in')
  recorder = visitRecorder({ post: (act, body, last) => sitePost(auth, `/activity/${act}`, body, last), where: () => page, visible: () => !document.hidden, resume: () => box.getItem('visit'), keep: id => box.setItem('visit', id) }); recorder.start(signedIn)
  for (const kind of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(kind, () => recorder.touch(), { passive: true, capture: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) recorder.report(true); else recorder.touch() }); setInterval(() => recorder.step(), 5000)
}
async function loadSolar() {
  if (!kit?.solar) return
  const now = new Date(), start = +period('day', +now).start
  try { const fine = await conn.sendMessagePromise(sun.recentRequest((now - start) / 3600000, kit.solar.inverters, now)), line = sun.powerLine(fine, h.energyNow(kit, states)?.made ?? null, now), up = line.findIndex(p => p.v > .02); solarLine = up < 0 ? line : line.slice(Math.max(0, up - 3)); paint() } catch { /* the next round tries again */ }
}
async function loadMotion() { const sensors = dash.buildMotion(states, reg); if (sensors.length) try { dash.readMotion(moved, await conn.sendMessagePromise(dash.motionRequest(sensors))); paint() } catch { /* motion from now on still counts */ } }

async function start() {
  const mine = await import('/custom/custom.js').catch(e => { if (skin.own) { setTimeout(() => { throw e }); notice('The custom folder has a mistake in it, so your own tabs are not shown.') } return null }); looks = looksFrom(mine); name = nameOf(looks, skin.id); live.themes = themesFrom(mine, skin.id, looks); begin = startOf(mine); addOwn(mine)
  if (!name) return pick('original', location.hash);
  skin.begin?.({ choices, choose, notice }); auth = currentLogin(); if (!auth) return signInPage()
  openLogo()
  try { conn = await createConnection({ auth, setupRetry: 2 }); live.settings = withDefaults(null, begin); await Promise.all([registries(), whoAmI(), loadPipelines(), loadSettings(), load3d(), loadCalendar(auth), loadLogo(auth), openOrder(conn, () => { if (kit && page === 'lights') build(true) }), places.open(conn, () => { if (kit && ['dash', 'settings'].includes(page)) build(true) }), made.open(conn, () => { if (kit && ['dash', 'settings'].includes(page)) build(true) })]) }
  catch (e) {
    if (e === ERR_INVALID_AUTH) { forget(); return signInPage('Your sign-in ended. Sign in again.') }
    return app.replaceChildren(el('div', { className: 'opening' }, el('p', { textContent: 'Home Assistant could not be reached. Check that it is running and that remote access is on.' }), el('button', { className: 'btn go', textContent: 'Try again', onclick: () => location.reload() }), el('button', { className: 'btn', textContent: 'Sign in again', onclick: () => { forget(); signInPage() } })))
  }
  shell(); setOnline(true); header(); record(); if (me?.is_admin) lookForUpdate(() => auth); if (page === 'map') openAt(room); if (page === 'map3d') openIn3d(room); loadMap(); if (viewOnly) loadAllowed().then(() => { if (kit) { shape = ''; refresh() } })
  conn.addEventListener('ready', () => { setOnline(true); restartCameras(); forgetPeople(); Promise.all([registries(), whoAmI(), loadPipelines(), loadSettings(), loadCalendar(auth), live.map === undefined && loadMap(), live.house === undefined && load3d(), viewOnly && loadAllowed()]).then(() => { shape = ''; refresh(); loadMotion(); header() }).catch(() => {}) })
  conn.addEventListener('disconnected', () => setOnline(false))
  conn.addEventListener('reconnect-error', (_, e) => { if (e === ERR_INVALID_AUTH) { forget(); signInPage('Your sign-in ended. Sign in again.') } })
  let waiting, queued = false, first = true
  for (const kind of ['area', 'device', 'entity', 'floor']) conn.subscribeEvents(() => { clearTimeout(waiting); waiting = setTimeout(() => registries().then(() => { shape = ''; refresh() }).catch(() => {}), 1000) }, `${kind}_registry_updated`).catch(() => {})
  subscribeEntities(conn, next => {
    for (const [id, s] of Object.entries(next)) if (s !== all[id] && !first && (id.startsWith('binary_sensor.') || id.startsWith('event.'))) { dash.noteMotion(moved, id, s); noteDoor(swung, id, s) }
    all = next; const never = settle(pressed, all); if (never.length) notice(`${never.length > 1 ? `${never.length} devices` : m.nameOf(all[never[0]])} did not confirm that.`)
    if (first && Object.keys(all).length) { first = false; refresh(); loadMotion(); loadSolar(); return }
    // A busy home sends many changes a second. Drawing four times a second is enough.
    if (!queued) { queued = true; setTimeout(() => { queued = false; if (reg) refresh() }, 250) }
  })
  addEventListener('popstate', () => { page = where(); room = decodeURIComponent(location.hash.split('/')[1] || ''); if (page === 'map') openAt(room); if (page === 'map3d') openIn3d(room); build() })
  setInterval(() => { tick(); if (!document.hidden && kit) { if (settle(pressed, all).length) refresh(); else paint() } }, 15000)
  setInterval(() => { if (!document.hidden) loadSolar() }, 5 * 60000)
}
start()

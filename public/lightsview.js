// Draws the Lights page for every look: rooms that open and close, and putting floors, rooms and lights in an order of your own. Also a room's lights and scenes on the Devices page, and the switch for the whole house on the dashboard. What the order means is worked out in lightorder.js.
// `ui` is what a page lends: el, say, toggle, deviceRow, onPaint, build, states, reg, rooms, now (how many are on), send, sure, notice, conn and viewOnly.
import { isOpen, setFold } from './folds.js'
import { arranged, homeOf, KEY, orderOf, putIn, tidy } from './lightorder.js'
import { toChange } from './lights.js'
import { isDown, lightDomain, nameOf, withColors } from './model.js'

// The order, kept by Home Assistant with the person's own account. Also someone who can only look may choose one, because it changes nothing in the home.
let order = null, loaded = false, saving = false, arranging = false, drawn = null
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export async function openOrder(conn, changed) {
  const got = v => { loaded = true; if (saving) return; const next = tidy(v?.value); if (same(next, order)) return; order = next; changed() }
  // Older versions of Home Assistant only answer once.
  try { await conn.subscribeMessage(got, { type: 'frontend/subscribe_user_data', key: KEY }) }
  catch { try { got(await conn.sendMessagePromise({ type: 'frontend/get_user_data', key: KEY })) } catch { /* the usual order, and keep() says so */ } }
}
// One change after another is saved in order, the newest last.
async function keep(ui, next) {
  if (!loaded) { ui.build(); return ui.notice('Your order could not be loaded, so nothing was changed. Refresh the page to try again.') }
  const before = order; order = next; if (saving) return
  saving = true; let sent, good = before
  try { do { sent = order; await ui.conn().sendMessagePromise({ type: 'frontend/set_user_data', key: KEY, value: sent }); good = sent } while (sent !== order) }
  catch { order = good; ui.build(); ui.notice('That order was not saved. Try again.') }
  saving = false
}

const on = (ui, ids) => ids.filter(id => ui.states()[id]?.state === 'on')
export function lightsPage(ui) {
  const { el, say } = ui
  // Someone who left the page comes back to the lights, not to arranging them.
  if (!drawn?.isConnected) arranging = false
  const count = el('p', { className: 'lead' }), groups = arranged(ui.rooms(), ui.reg(), order), change = to => { arranging = to; ui.build(); drawn.querySelector('.arrange')?.focus({ preventScroll: true }) }
  const arrange = el('button', { type: 'button', className: arranging ? 'btn go arrange' : 'btn arrange', textContent: arranging ? 'Done' : 'Arrange', onclick: () => change(!arranging) })
  if (arranging) {
    say(count, 'Arrange your lights')
    const usual = el('button', { type: 'button', className: 'btn', textContent: 'Usual order', hidden: !order, onclick: async () => { if (!await ui.sure('Go back to the usual order? Yours is forgotten.', 'Yes')) return; keep(ui, null); ui.build(); drawn.querySelector('.arrange')?.focus({ preventScroll: true }) } })
    return drawn = el('div', { className: 'lights-page' }, el('div', { className: 'lead-row' }, count, arrange, usual), el('p', { className: 'soft', textContent: 'Drag by the dots, or use the arrows. Open a room with + to arrange its lights. This is your own order: it follows you to your other devices, and nobody else sees it.' }), arranger(ui, groups, usual))
  }
  const off = el('button', { type: 'button', className: 'btn', textContent: 'Turn all lights off', onclick: () => { const ids = on(ui, ui.rooms().flatMap(r => r.lights)); if (ids.length) ui.send(ids, lightDomain(ids), 'turn_off', {}, `Turn off all ${ids.length} lights that are on?`) } })
  ui.onPaint(() => { const l = ui.now(); say(count, `${l.on} of ${l.count} lights are on${l.known < l.count ? `, ${l.count - l.known} not responding` : ''}`); off.hidden = ui.viewOnly() || !l.on })
  return drawn = el('div', { className: 'lights-page' }, el('div', { className: 'lead-row' }, count, off, arrange), groups.map(f => el('div', { className: 'group' }, f.name ? el('h3', { textContent: f.name }) : null, el('div', { className: 'cards' }, f.rooms.map(r => roomCard(ui, r))))))
}

// + and − open and close something below them.
function opener(ui, id, name, list, note) {
  const { el, say } = ui, sign = el('i', { 'aria-hidden': 'true' }), button = el('button', { type: 'button', className: 'unfold', onclick: () => { setFold(id, list.hidden); show() } }, sign, el('span', {}, el('span', { textContent: name }), note))
  const show = () => { list.hidden = !isOpen(id); say(sign, list.hidden ? '+' : '−'); button.setAttribute('aria-expanded', String(!list.hidden)) }
  show(); return button
}
function roomCard(ui, r) {
  const list = lightList(ui, r), { open, all } = roomHead(ui, r, `lights:${r.id}`, list)
  return ui.el('section', { className: 'panel card room-lights' }, ui.el('h2', {}, open, all), list)
}
const lightList = (ui, r) => ui.el('ul', {}, r.lights.map(id => ui.deviceRow(id, r.name, '', withColors)))
// The room's name with + or −, and the switch for all its lights. `among`: other devices are in the same card, so the words say that they are about lights.
function roomHead(ui, r, fold, list, among) {
  const { el, say } = ui, states = ui.states, note = el('small')
  const all = ui.toggle(`All lights in ${r.name}`, () => { const to = on(ui, r.lights).length ? 'off' : 'on', ids = toChange(r.lights, states(), to); if (ids.length) ui.send(ids, lightDomain(ids), `turn_${to}`) })
  ui.onPaint(() => {
    const lit = on(ui, r.lights).length, down = r.lights.filter(id => isDown(states()[id])).length, n = r.lights.length
    say(note, (down === n ? among ? 'Lights not responding' : 'Not responding' : n === 1 ? among ? `1 light, ${lit ? 'on' : 'off'}` : lit ? 'On' : 'Off' : lit ? `${lit} of ${n}${among ? ' lights' : ''} on` : `${n} lights, all off`) + (down && down < n ? `, ${down} not responding` : ''))
    all.paint(lit > 0, down === n, r.lights.some(id => states()[id]?.waiting))
  })
  return { open: opener(ui, fold, r.name, list, note), all: all.node }
}
// A room on the Devices page. Only the lights close: what the room's own light offers, such as one brightness for all, and the other devices stay in sight. `parts` come from cardOf.
export function roomDevices(ui, r, parts) {
  const { el } = ui, { lights, group, rest } = parts, row = id => ui.deviceRow(id, r.name, '', withColors); if (!lights.length) return null
  const list = lightList(ui, { ...r, lights }), { open, all } = roomHead(ui, { ...r, lights }, `devices:${r.id}`, list, true)
  return el('section', { className: 'panel card room-lights with-rest' }, el('h2', {}, open, all), group ? el('ul', { className: 'together' }, ui.deviceRow(group, '', 'All together', s => withColors(s).filter(c => c.kind !== 'toggle'))) : null, list, rest.length ? el('ul', { className: 'others' }, rest.map(row)) : null)
}
// A room's scenes, which can be dozens, open and close the same way. On the Devices page and beside both maps.
export function roomScenes(ui, r, ids) {
  const { el } = ui; if (!ids.length) return null
  const list = el('ul', {}, ids.map(id => ui.deviceRow(id, r.name))), note = el('small', { textContent: ids.length === 1 ? '1 scene' : `${ids.length} scenes` })
  return el('section', { className: 'panel card room-lights' }, el('h2', {}, opener(ui, `scenes:${r.id}`, 'Scenes', list, note)), list)
}
// All lights of the house, on or off. Two buttons instead of one switch, because usually some are on, and then a switch could only turn them off. Both ask first.
export function houseSwitch(ui) {
  const { el } = ui, ids = () => ui.rooms().flatMap(r => r.lights)
  const button = (to, name) => el('button', { type: 'button', textContent: name, 'aria-label': `Turn all lights ${to}`, onclick: () => {
    const list = toChange(ids(), ui.states(), to), n = list.length, was = to === 'on' ? 'off' : 'on'
    if (n) ui.send(list, lightDomain(list), `turn_${to}`, {}, n === 1 ? `Turn ${to} the one light that is ${was}?` : `Turn ${to} all ${n} lights that are ${was}?`); else ui.notice(`All lights that respond are already ${to}.`)
  } })
  const yes = button('on', 'On'), no = button('off', 'Off')
  const node = el('div', { className: 'house-lights' }, el('span', {}, el('small', { textContent: 'Whole house' }), el('strong', { textContent: 'All lights' })), el('div', { className: 'seg', role: 'group', 'aria-label': 'All lights in the house' }, yes, no))
  ui.onPaint(() => { const l = ui.now(); node.hidden = ui.viewOnly() || !l.count; yes.disabled = no.disabled = !l.known; yes.setAttribute('aria-pressed', String(l.known > 0 && l.on === l.known)); no.setAttribute('aria-pressed', String(l.known > 0 && !l.on)) })
  return node
}

// ---- Arranging ----
// The lines on the page are the order: a move changes them at once, and then what they say is kept.
function arranger(ui, groups, usual) {
  const { el } = ui, rooms = ui.rooms(), box = el('div', { className: 'arranger' })
  const items = list => [...list.children], read = () => items(box).map(f => ({ id: f.dataset.id, rooms: items(f.lastChild).map(r => ({ id: r.dataset.id, lights: items(r.lastChild).map(l => l.dataset.id) })) }))
  const save = () => { usual.hidden = false; keep(ui, orderOf(read(), order)) }
  const ends = list => items(list).forEach((n, i, all) => { const [up, down] = n.querySelector('.moves').children; up.disabled = i === 0; down.disabled = i === all.length - 1 })
  const moves = (name, nodeOf) => {
    const step = (by, label, sign) => el('button', { type: 'button', className: 'btn', textContent: sign, 'aria-label': `Move ${name} ${label}`, onclick: e => {
      const node = nodeOf(), list = node.parentElement, other = by < 0 ? node.previousElementSibling : node.nextElementSibling; if (!other) return
      if (by < 0) other.before(node); else other.after(node); ends(list); const b = e.currentTarget; (b.disabled ? b.parentElement.querySelector(':enabled') : b)?.focus({ preventScroll: true }); node.scrollIntoView({ block: 'nearest' }); save()
    } })
    return el('span', { className: 'moves' }, step(-1, 'up', '↑'), step(1, 'down', '↓'))
  }
  const line = (node, name, title, ...more) => { const head = el('div', { className: 'line' }, grip(ui, node, () => { ends(node.parentElement); save() }), title, ...more, moves(name, () => node)); node.prepend(head); return node }
  const lightLine = (id, r) => {
    const name = nameOf(ui.states()[id]), home = homeOf(rooms, id), where = el('select', { 'aria-label': `Room for ${name}`, onchange: () => { keep(ui, putIn(orderOf(read(), order), id, where.value, home)); setFold(`arrange:${where.value}`, true); ui.build(); [...drawn.querySelectorAll('.arranger li')].find(n => n.dataset.id === id)?.querySelector('select').focus() } }, [...rooms].sort((a, b) => !a.id - !b.id || a.name.localeCompare(b.name, undefined, { numeric: true })).map(x => el('option', { value: x.id, textContent: x.name, selected: x.id === r.id })))
    const node = el('li'); node.dataset.id = id; return line(node, name, el('b', { textContent: name }), rooms.length > 1 ? where : null)
  }
  const roomLine = r => { const list = el('ol', {}, r.lights.map(id => lightLine(id, r))), node = el('li', { className: 'panel' }, list); node.dataset.id = r.id; ends(list); return line(node, r.name, opener(ui, `arrange:${r.id}`, r.name, list, null)) }
  box.append(...groups.map(f => {
    const list = el('ol', {}, f.rooms.map(roomLine)), node = el('section', {}, list); node.dataset.id = f.id; ends(list)
    return line(node, f.name || 'these rooms', el('h3', { textContent: f.name || 'Rooms' }))
  }))
  ends(box); if (groups.length < 2) for (const n of box.querySelectorAll(':scope > section > .line > :is(.grip, .moves)')) n.hidden = true
  return box
}
// A handle to drag a line by, with a mouse, a pen or a finger. The others step aside, so the one that is held never leaves the page and keeps the pointer.
function grip(ui, node, done) {
  const handle = ui.el('span', { className: 'grip', 'aria-hidden': 'true', textContent: '⠿' }); let held = null
  handle.addEventListener('pointerdown', e => { if (e.button || held) return; e.preventDefault(); held = { first: node.previousElementSibling }; handle.setPointerCapture(e.pointerId); node.classList.add('held') })
  handle.addEventListener('pointermove', e => {
    if (!held) return
    const before = node.previousElementSibling, after = node.nextElementSibling, middle = n => { const r = n.firstChild.getBoundingClientRect(); return r.top + r.height / 2 }
    if (before && e.clientY < middle(before)) node.after(before); else if (after && e.clientY > middle(after)) node.before(after)
    // Near the edge of the page, it scrolls along.
    const title = node.closest('.sheet')?.querySelector('header'), edge = e.clientY < (title ? title.getBoundingClientRect().bottom + 45 : 110) ? -14 : e.clientY > innerHeight - 110 ? 14 : 0; if (edge) { const main = node.closest('main'); main?.scrollBy(0, edge); scrollBy(0, edge) }
  })
  const end = () => { if (!held) return; const moved = held.first !== node.previousElementSibling; held = null; node.classList.remove('held'); if (moved) done() }
  handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end); return handle
}

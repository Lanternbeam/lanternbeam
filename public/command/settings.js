// The Settings page. The first cards are kept in this browser. The others are for administrators, and the setup page uses the same choices.
import { live } from '/command/live.js'
import { el, say } from '/command/ui.js'
import { about, lookButtons, nameOf } from '/look.js'
import { picks, soft, toggle } from '/command/controls.js'
import { skin } from '/command/skin.js'
import { sitePost as post } from '/auth.js'
import { calendarSettings, calendarState } from '/calview.js'
import { arrangePage, arrangeState } from '/arrange.js'
import { fold, many } from '/folds.js'
import { aboutLogo, logoSettings, logoState } from '/logoview.js'
import { versionLine } from '/updateview.js'
import { twoSides } from '/bed.js'
import { doorsOn } from '/map.js'
import { MAPS } from '/maps.js'
import { roomsFor } from '/maphelp.js'
import { mapHelp } from '/maphelpview.js'
import * as power from '/power.js'
import * as set from '/settings.js'
import { WALKS } from '/steps.js'

// What the calendar borrows from this page.
export const forCalendar = { el, btn: 'btn', notice: words => live.notice(words), flip: (name, on, press) => { const t = toggle(name, press); t.paint(on); return t.node }, conn: () => live.conn, auth: () => live.auth, states: () => live.states, reg: () => live.reg, viewOnly: () => live.viewOnly, onPaint: f => live.onPaint(f), build: () => live.build(true), open: () => live.go('calendar') }

let saving = null
export async function loadSettings() { if (saving) return; try { live.settings = set.withDefaults((await post(live.auth, '/settings/read', {})).settings, live.begin); live.settingsFailed = false } catch { live.settingsFailed = true } }
// One change after another is saved in order, the newest last. The page is drawn again with what was chosen. Says whether it is saved.
export async function save(change) {
  if (live.settingsFailed) { live.notice('The shared settings could not be loaded, so nothing was changed. Refresh the page to try again.'); return false }
  const good = live.settings; live.settings = { ...good, ...change }; live.build(true)
  return saving ||= sendAll(good)
}
async function sendAll(good) {
  let failed = false
  try { let sent; do { sent = live.settings; await post(live.auth, '/settings/save', { settings: sent }); good = sent } while (sent !== live.settings) } catch { failed = true }
  saving = null; if (failed) { live.settings = good; await loadSettings(); live.build(true); live.notice('That was not saved. Try again.') } return !failed
}
// A card that opens and closes. One inside it, with a few more choices, is a part.
const card = (id, title, state, ...kids) => el('section', { className: 'panel card' }, fold(el, { id, title, state }, ...kids)), part = (id, title, state, ...kids) => fold(el, { id, title, state, part: true }, ...kids)
const line = (name, about, ...kids) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: name }), about instanceof Node ? about : el('small', { textContent: about || '' })), el('div', { className: 'acts' }, kids))
const pickOne = (id, label, options, now, done) => { const box = el('select', { id, onchange: () => { done(box.value); document.getElementById(id)?.focus() } }, options.map(([value, name]) => el('option', { value, textContent: name }))); box.value = now; return el('div', { className: 'option' }, el('label', { htmlFor: id, textContent: label }), box) }
const without = (from, key) => Object.fromEntries(Object.entries(from).filter(([k]) => k !== key)), AUTO = '(auto)', gone = (id, list, words) => id && !list.some(([x]) => x === id) ? [[id, words]] : []

function equipmentCard() {
  const { settings } = live, all = set.everything(live.states, live.reg, settings), plugs = all.plugs.map(p => [p.id, p.name]), lost = 'A plug that is no longer there'
  const more = {
    bambu: () => all.printers.length && plugs.length ? all.printers.map((p, i) => { const guess = power.plugFor(p, all.plugs, all.printers, without(settings.plugs, p.id)), kept = settings.plugs[p.id]; return pickOne(`set-plug-${i}`, `Power plug for ${p.name}`, [[AUTO, `By name (${guess ? guess.name : 'none found'})`], ['', 'No plug'], ...plugs, ...gone(kept, plugs, lost)], kept ?? AUTO, v => save({ plugs: v === AUTO ? without(settings.plugs, p.id) : { ...settings.plugs, [p.id]: v } })) }) : [],
    sleep: () => all.beds.filter(twoSides).map((b, i) => pickOne(`set-side-${i}`, `Right side of ${all.beds.length > 1 ? b.name : 'the bed'}`, [['', 'Not chosen'], ...b.people.map(p => [p.name, p.name])], b.paired ? settings.right[b.id] : '', v => save({ right: v ? { ...settings.right, [b.id]: v } : without(settings.right, b.id) }))),
    fridge: () => plugs.length ? [pickOne('set-fridge', 'Power plug for the refrigerator', [['', 'By name'], ...plugs, ...gone(settings.fridge, plugs, lost)], settings.fridge, v => save({ fridge: v }))] : [],
  }
  const parts = { bambu: ['Power plugs', n => many(n, 'printer')], sleep: ['Sides of the bed', n => many(n, 'bed')], fridge: ['Power plug', () => '1 choice'] }, here = set.INTEGRATIONS.filter(one => set.found(one.id, all)), off = here.filter(one => settings.off.includes(one.id)).length
  return card('equipment', 'Equipment', `${here.length} found${off ? `, ${off} turned off` : ''}`, soft('Turned off, a device is listed with its room like any other.'), el('ul', {}, set.INTEGRATIONS.map(one => {
    const here = set.found(one.id, all), on = !settings.off.includes(one.id), t = here && toggle(`Show ${one.name}`, () => save({ off: on ? [...settings.off, one.id] : settings.off.filter(x => x !== one.id) })); if (t) t.paint(on)
    const inner = on && (here || one.id === 'fridge') ? more[one.id]?.() || [] : [], [title, count] = parts[one.id] || []
    return [line(one.name, here ? `${one.count(all)} in Home Assistant` : 'Not found in Home Assistant', t?.node), inner.length ? el('li', { className: 'under' }, part(`equipment-${one.id}`, title, count(inner.length), inner)) : null, here ? null : el('li', { className: 'under' }, part(`add-${one.id}`, 'How to add it', '', soft(one.how), one.guide ? el('a', { href: one.guide, target: '_blank', rel: 'noreferrer', textContent: 'Read its guide' }) : null))]
  })))
}
function mapCard() {
  const { settings, map, kit } = live, shown = settings.maps, flat = shown !== '3d', none = 'Not added yet. Press the i for the steps.', lost = 'Could not be loaded. Refresh the page to try again.'
  const help = { el, btn: 'btn', rooms: () => roomsFor(live.rooms(), live.states, live.reg, kit, map) }, kinds = [['map', 'Floor plan', map ? map.floors.length ? many(map.floors.length, 'floor') : none : map === null ? none : lost], ['map3d', '3D map', live.house ? many(live.house.rooms.length, 'place') : live.house === null ? none : lost]]
  const which = [soft('The Map tab shows your floor plan, your home in 3D, or both with a switch between them.'), el('ul', { className: 'map-kinds' }, kinds.map(([id, name, state]) => line(name, state, mapHelp(help, id)))), pickOne('set-maps', 'The Map tab shows', MAPS, shown, v => save({ maps: v }))]
  const words = { both: 'Floor plan and 3D', flat: 'Floor plan', '3d': '3D map' }[shown]
  // Footprints walk on the floor plan only.
  if (!flat || !map?.floors.length) return card('map', 'Map', words, ...which)
  const rooms = live.rooms(), spots = rooms.filter(r => map.floors.some(f => f.rooms.some(x => x.area === r.id))).map(r => [r.id, r.name])
  const doors = doorsOn(map, rooms, live.states, live.reg, kit)
  return card('map', 'Map', `${words}, footprints ${settings.walk} seconds`, ...which, soft('On the floor plan, footprints walk around in a room while something moves there. New motion starts the time again, and so does a door that opens or closes.'), pickOne('set-walk', 'Footprints stay after motion', WALKS.map(n => [String(n), `${n} seconds`]), String(settings.walk), v => save({ walk: Number(v) })),
    doors.length ? part('map-doors', 'Footprints at doors', many(doors.length, 'door'), doors.map((d, i) => { const chosen = settings.doors[d.id], own = spots.find(([id]) => id === d.room)?.[1] || d.room; return pickOne(`set-door-${i}`, `${d.name}: footprints in`, [[AUTO, `Its own room (${own})`], ['', 'No footprints'], ...spots.filter(([id]) => id !== d.room), ...gone(chosen, spots, 'A room that is no longer on the map')], chosen ?? AUTO, v => save({ doors: v === AUTO ? without(settings.doors, d.id) : { ...settings.doors, [d.id]: v } })) })) : null)
}
function linksCard() {
  const { links } = live.settings, name = el('input', { type: 'text', maxLength: 30, required: true, autocomplete: 'off', placeholder: 'Router', 'aria-label': 'Name of the link' }), url = el('input', { type: 'url', maxLength: 300, required: true, pattern: 'https?://.+', title: 'An address that starts with https:// or http://', placeholder: 'https://', autocomplete: 'off', 'aria-label': 'Address of the link' })
  return card('links', 'Links', links.length ? many(links.length, 'link') : 'None', soft(`Up to ${set.MOST_LINKS} links to other pages. They stand at the top of Lanternbeam, the first look.`), links.length ? el('ul', {}, links.map((l, i) => el('li', { className: 'row' }, el('span', {}, el('a', { href: l.url, rel: 'noreferrer', textContent: l.name }), el('small', { textContent: l.url })), el('button', { type: 'button', className: 'btn', textContent: 'Remove', 'aria-label': `Remove ${l.name}`, onclick: () => save({ links: links.filter((_, n) => n !== i) }) })))) : null,
    links.length < set.MOST_LINKS ? el('form', { className: 'add', onsubmit: e => { e.preventDefault(); save({ links: [...links, { name: name.value.trim(), url: url.value.trim() }] }) } }, name, url, el('button', { className: 'btn', textContent: 'Add link' })) : null)
}

// How this skin looks on this screen. Wizard also has its color and its creatures, and Galaxy its side and its ships.
function skinCard(mine, option) {
  const own = skin.outfit; if (!own) return card('motion', 'Motion', 'Moving or calm', el('ul', {}, option('Calm', skin.calm || 'Keeps the core still. Saves battery on a tablet.', 'calm')))
  const choice = el('div'), show = () => choice.replaceChildren(picks(own.label, own.list, mine.choices[own.key] || own.list[0][0], id => { mine.choose(own.key, id); own.wear(id); show(); choice.querySelector('[aria-pressed=true]').focus() })); show()
  return card('motion', own.title, `${own.label}, ${own.extra[0].toLowerCase()}, calm`, choice, el('ul', {}, option(...own.extra, 'creatures', true), option('Calm', own.calm, 'calm')))
}

// `mine` has what belongs to this browser or this person: placing, choices, choose(key, value), pipelines, pipeNow(), newTalk(), signOut().
export function settingsPage(sheet, mine) {
  const { choices, pipelines } = mine, option = (name, about, key, usual) => { const now = () => choices[key] ?? !!usual, t = toggle(name, () => { mine.choose(key, !now()); t.paint(now()); t.node.disabled = false; skin.changed?.() }); t.paint(now()); t.node.disabled = false; return line(name, about, t.node) }
  const pick = pipelines?.list.length ? el('select', { 'aria-label': 'Assistant', onchange: () => { mine.choose('pipeline', pick.value); mine.newTalk(); said() } }, el('option', { value: '', textContent: `Home Assistant’s choice (${pipelines.list.find(p => p.id === pipelines.preferred)?.name || 'none'})` }), pipelines.list.map(p => el('option', { value: p.id, textContent: p.name }))) : null, can = el('small')
  const said = () => { const p = mine.pipeNow(); say(can, p ? `${p.tts_engine ? 'Can' : 'Can’t'} read answers out loud` : 'Home Assistant did not give its list of assistants. The preferred one is used.') }
  if (pick) pick.value = pipelines.list.some(p => p.id === choices.pipeline) ? choices.pipeline : ''; said()
  const own = [card('assistant', 'Assistant', 'Who answers, and whether out loud', el('ul', {}, el('li', { className: 'row' }, el('span', {}, el('b', { textContent: 'Assistant' }), can), pick), option('Speak answers', 'Answers are read out loud.', 'voice')), soft('What the assistant can reach is chosen in Home Assistant under Settings, Voice assistants, Expose. It won’t unlock doors, and it asks before a command that could cut power.')),
    card('look', 'What this page looks like', nameOf(live.looks, skin.id) || '', soft(about(live.looks)), lookButtons(el, skin.id, live.looks)), skinCard(mine, option), card('account', 'Account', live.me?.name || 'Unnamed user', el('p', { textContent: `Signed in as ${live.me?.name || 'an unnamed user'}${live.viewOnly ? ', view only' : live.me?.is_admin ? ', administrator' : ''}.` }), el('button', { type: 'button', className: 'btn', textContent: 'Sign out', onclick: mine.signOut }))]
  own.push(card('home-assistant', 'Home Assistant', live.me?.is_admin ? 'Automations and integrations' : 'Automations', soft('What runs by itself, and what is connected.'), el('div', { className: 'acts start' }, el('a', { className: 'btn', href: '#automations', textContent: 'Automations' }), live.me?.is_admin ? el('a', { className: 'btn', href: '#integrations', textContent: 'Integrations' }) : null)))
  const body = [versionLine({ el, btn: 'btn' }), el('h3', { textContent: 'On this screen only' }), el('div', { className: 'cards' }, own)]
  const widgets = card('widgets', 'Dashboard', arrangeState(mine.placing.now(), mine.placing.here), arrangePage(mine.placing)); widgets.id = 'widgets'
  body.splice(1, 0, el('h3', { textContent: 'For you, on all your devices' }), widgets)
  if (live.me?.is_admin) {
    const name = el('input', { type: 'text', id: 'set-name', maxLength: 40, value: live.settings.name, placeholder: 'My home', autocomplete: 'off', onchange: () => save({ name: name.value.trim() }) })
    body.push(el('h3', { textContent: 'For everyone, in every look' }), live.settingsFailed ? el('p', { textContent: 'The shared settings could not be loaded. Refresh the page to try again.' }) : el('div', { className: 'cards halves' }, equipmentCard(), el('div', { className: 'pile' }, card('calendar', 'Calendar', calendarState(), soft('Optional. Shows an Apple, Google or public calendar, or any other calendar in Home Assistant.'), ...calendarSettings(forCalendar)), mapCard(), card('name', 'Name', live.settings.name || 'Not set', el('div', { className: 'option' }, el('label', { htmlFor: 'set-name', textContent: 'Name of your home' }), name)), card('logo', 'Logo', logoState(), soft(aboutLogo), ...logoSettings(forCalendar)), linksCard())))
  }
  return sheet('Settings', 'Saved as you go.', body)
}

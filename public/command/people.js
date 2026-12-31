// The People page: who can sign in, what each may do, and which cameras view-only people see.
import { live } from '/command/live.js'
import { el, say } from '/command/ui.js'
import { card, day, fact, picks, soft, toggle } from '/command/controls.js'
import { sitePost as post } from '/auth.js'
import { eventWords, spentWords, timeWords, whenWords } from '/activity.js'
import * as cams from '/cameras.js'
import * as ppl from '/people.js'

const LEVELS = { full: 'Full control', view: 'View only' }
let people = null, visits = null, saving = false
export const forgetPeople = () => { people = null }

async function setAccess(person, access) {
  if (access === person.access) return
  if (!live.online) return live.notice('Not connected to Home Assistant, so nothing was changed.')
  const question = person.access === 'admin' ? `${person.name} is an administrator. Change to ${LEVELS[access].toLowerCase()}? Only Home Assistant’s own settings can make them an administrator again.` : `Change ${person.name} to ${LEVELS[access].toLowerCase()}?`
  if (!await live.sure(question, 'Change')) return
  try { await live.conn.sendMessagePromise(ppl.changeRequest(person, access)) } catch (e) { live.notice(`${person.name} was not changed. ${e?.message || ''}`.trim()) }
  // What is shown afterwards is what Home Assistant now holds, not what was asked for.
  people = null; live.build()
}
function visitsOf(p) {
  if (!visits) return null
  if (visits.failed) return soft('The record of visits could not be loaded.')
  const r = visits.people?.[p.id]; if (!r) return soft('No visits recorded yet.')
  const one = (label, value) => { const f = fact(label); f.set(value); return f.node }, log = el('div', { className: 'log' }), more = el('details', { open: visits.open.has(p.id) }, el('summary', { textContent: 'Activity' }), log)
  const show = list => log.replaceChildren(...list.map(v => el('section', {}, el('h3', { textContent: `${whenWords(v.started)}, ${spentWords(v.seconds)}` }), v.events.length ? el('ol', {}, v.events.map(e => el('li', {}, el('time', { textContent: timeWords(e.at) }), el('span', { textContent: eventWords(e) })))) : soft('Nothing else was opened.'))))
  const load = () => { const kept = visits, had = kept.lists.get(p.id); if (had) return show(had); log.replaceChildren(soft('Loading')); post(live.auth, '/activity/read', { user: p.id }).then(a => { kept.lists.set(p.id, a.visits); show(a.visits) }).catch(() => log.replaceChildren(soft('The visits could not be loaded. Close this and open it again.'))) }
  more.addEventListener('toggle', () => { if (more.open) { visits.open.add(p.id); load() } else visits.open.delete(p.id) })
  return el('div', { className: 'visited' }, el('dl', {}, one('Last signed in', r.signedIn ? whenWords(r.signedIn) : 'Not recorded yet'), r.last ? one('Last visit', whenWords(r.last.started)) : null, r.last ? one('Time on last visit', spentWords(r.last.seconds)) : null, one('Time in last 7 days', r.week ? spentWords(r.week) : 'None')), r.last ? more : null)
}

// Quick changes one after another are saved in order, the newest last.
async function saveCameras(next) {
  live.allowed = next; if (saving) return; saving = true
  try { let sent; do { sent = live.allowed; await post(live.auth, '/cameras/save', { cameras: sent }) } while (sent !== live.allowed) } catch { live.allowed = undefined; await live.loadAllowed(); live.notice('The camera choice was not saved. Try again.') }
  saving = false; live.paint()
}
function camerasCard() {
  const list = el('ul'), known = () => live.allowed === null || Array.isArray(live.allowed)
  const show = () => {
    const all = cams.listCameras(live.states, live.reg)
    if (!known()) return list.replaceChildren(soft('The camera choice could not be loaded. Open this page again to retry.'))
    list.replaceChildren(...all.length ? all.map(c => {
      const note = el('small'), t = toggle(`Show ${c.name} to view-only people`, () => { if (known()) { saveCameras(cams.changed(live.allowed, c.id, !cams.mayShow(c.id, live.allowed), all)); live.paint() } })
      live.onPaint(() => { const on = cams.mayShow(c.id, live.allowed); t.paint(on); say(note, [c.room, on ? 'shown' : 'hidden'].filter(Boolean).join(', ')) }); return el('li', { className: 'row' }, el('span', {}, el('b', { textContent: c.name }), note), t.node)
    }) : [soft('Home Assistant has no cameras.')]); live.paint()
  }
  if (known()) show(); else { list.append(soft('Loading')); live.loadAllowed().then(() => { if (list.isConnected) show() }) }
  return card('Cameras for view-only people', soft('Choose what everyone set to view only sees here and in Original. After your first change, new cameras stay hidden until you turn them on.'), list, soft('Home Assistant itself can’t hide a camera, so someone who signs in to its own app can still find every camera there.'))
}

export function peoplePage(sheet) {
  if (!live.me?.is_admin) return sheet('People', '', el('p', { textContent: 'Only administrators see who can sign in.' }))
  const list = el('ul', { className: 'folk' }), about = soft()
  const show = () => list.replaceChildren(...people.map(p => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: p.name + (p.you ? ' (you)' : '') }), el('small', { textContent: [p.username && `Signs in as ${p.username}`, ...p.notes].filter(Boolean).join('. ') })),
    p.fixed ? el('strong', { textContent: 'Administrator' }) : picks(`What ${p.name} can do`, [...p.access === 'admin' ? [['admin', 'Administrator']] : [], ...Object.entries(LEVELS)], p.access, to => setAccess(p, to)), visitsOf(p))))
  if (people) show()
  else { list.append(soft('Loading')); live.conn.sendMessagePromise({ type: 'config/auth/list' }).then(users => { people = ppl.buildPeople(users, live.me); if (list.isConnected) show() }).catch(() => list.replaceChildren(soft('Home Assistant did not send its list of people. Refresh the page to try again.'))) }
  const explain = () => say(about, visits?.since ? `Visits are recorded since ${day(visits.since, { month: 'long', day: 'numeric' })} and kept for 90 days, here and in Original together.` : '')
  if (visits) explain(); else post(live.auth, '/activity/read', {}).catch(() => ({ failed: true })).then(a => { visits = { ...a, lists: new Map(), open: new Set() }; if (list.isConnected) { explain(); if (people) show() } })
  return sheet('People', 'These are Home Assistant’s own users. To add or remove someone, use Settings, People in Home Assistant.', el('div', { className: 'cards halves' }, card('Who can sign in', list, about), camerasCard()))
}

// Shows the version, and says when a newer one is out, in every look. What a release means is worked out in updates.js.
// `ui` is what a page lends: el, btn (its class for buttons), auth, and open (goes to Settings).
import { sitePost } from '/auth.js'
import { VERSION } from './settings.js'
import { KINDS, LISTED, PROJECT, actsAs, isNewer, kindOf, newsSince, promptFor, stepsTo } from './updates.js'

export const running = actsAs(location.search, VERSION)
const EVERY = 6 * 3600000
// told: the last answer. found: the same, when it has something newer than this copy.
let told = null, found = null, timer, look = null

// Administrators only, because only they can do something about it. Without an answer nothing is shown.
export function lookForUpdate(auth) {
  look = async again => {
    let ok = false
    try { const r = await sitePost(auth(), '/updates/read', { again }); ok = !r.failed; told = r.version ? r : null; found = isNewer(r.version, running) ? r : null } catch { /* asked again later */ }
    paint(); return ok
  }
  clearInterval(timer); timer = setInterval(() => look(false), EVERY); return look(false)
}
// The notices are found on the page each time, so a page that was drawn again needs no bookkeeping.
const paint = () => { for (const node of document.querySelectorAll('[data-update]')) fill(node); for (const node of document.querySelectorAll('[data-versions]')) list(node) }
function fill(node) {
  node.hidden = !found; if (!found) return
  const words = `Version ${found.version} is available`, long = node.querySelector('.long'); if (long.textContent !== words) long.textContent = words
  if (node.localName === 'button') node.setAttribute('aria-label', `${words}. Open Settings`)
}

// Next to the version on the dashboard. `short` is shown instead where there is little room.
export function updateBadge({ el, open }, short = '') {
  const node = el('button', { type: 'button', className: 'update-badge', 'data-update': '', onclick: open }, el('span', { className: 'long' }), short ? el('span', { className: 'short', textContent: short }) : null)
  node.classList.toggle('shrinks', !!short); fill(node); return node
}
// At the top of Settings, with the button that explains the update.
export function versionLine(ui) {
  const { el } = ui, more = el('span', { className: 'update-new', 'data-update': '' }, el('strong', { className: 'long' }), el('button', { type: 'button', className: 'update-info', 'aria-label': 'About this update', 'aria-haspopup': 'dialog', title: 'About this update', onclick: () => explain(ui, found.version) }, 'i'))
  fill(more)
  const said = el('span', { className: 'update-said', role: 'status' })
  const check = look && el('button', { type: 'button', className: ui.btn, textContent: 'Check now', 'aria-label': 'Check for a new version', onclick: async () => {
    check.disabled = true; said.textContent = 'Checking…'
    const ok = await look(true); said.textContent = !ok ? 'GitHub could not be asked. Try again later.' : found ? '' : 'You have the newest version.'; check.disabled = false
  } })
  const line = el('div', { className: 'version-line' }, el('span', { textContent: `Lanternbeam version ${running}` }), more, check, said); if (!look) return line
  const pick = el('select', { id: 'update-version' }), picker = el('div', { className: 'version-pick', 'data-versions': '' }, el('label', { htmlFor: 'update-version', textContent: 'Choose a version' }), pick,
    el('button', { type: 'button', className: ui.btn, textContent: 'Show how', 'aria-haspopup': 'dialog', onclick: () => explain(ui, pick.value) }))
  pick.onchange = () => { picker.lastChild.disabled = pick.value === running }
  list(picker); return el('div', {}, line, picker)
}

// Every release in groups, with what it would mean for this copy. It starts on the newest, and a choice stays while the list is filled again.
function list(node) {
  const all = told?.versions || [], pick = node.querySelector('select'), key = all.join(); node.hidden = all.length < 2
  if (node.hidden || pick.dataset.key === key) return
  const was = pick.value, groups = [['Newer', v => isNewer(v, running)], ['You have', v => v === running], ['Older', v => isNewer(running, v)]]
  pick.replaceChildren(...groups.map(([label, is]) => {
    const group = document.createElement('optgroup'); group.label = label
    group.append(...all.filter(is).map(v => { const kind = kindOf(v, running); return new Option(['same', 'older'].includes(kind) ? v : `${v}, ${KINDS[kind]}`, v) })); return group
  }).filter(g => g.children.length))
  pick.dataset.key = key; pick.value = all.includes(was) ? was : told.version; pick.onchange()
}

function explain({ el, btn }, to) {
  const back = isNewer(running, to), news = back ? newsSince(told.log, to, running) : newsSince(told.log, running, to), link = (url, words) => el('a', { href: url, target: '_blank', rel: 'noreferrer', textContent: words })
  const said = el('span', { className: 'update-said', role: 'status' }), guide = `${PROJECT}/blob/v${told.version}/docs/update.md`
  const prompt = el('textarea', { readOnly: true, rows: 9, value: promptFor(running, to), 'aria-label': 'Text for your AI assistant' })
  const copy = el('button', { type: 'button', className: `${btn} go`, textContent: 'Copy the text', onclick: async () => {
    try { await navigator.clipboard.writeText(prompt.value); said.textContent = 'Copied.' }
    catch { prompt.focus(); prompt.select(); said.textContent = 'The text is selected. Copy it from there.' }
  } })
  const part = n => [el('h4', { textContent: `${n.version}${n.date ? `, ${n.date}` : ''}` }), el('ul', {}, ...n.lines.map(l => el('li', {}, ...l.map(p => p.url ? link(p.url, p.text) : p.text))))], older = news.slice(1)
  const box = el('dialog', { className: 'update', 'aria-labelledby': 'update-title', onclose: () => box.remove() },
    el('div', { className: 'update-top' }, el('h2', { id: 'update-title', textContent: back ? `Go back to version ${to}` : to === told.version ? `Version ${to} is available` : `Update to version ${to}` }), el('button', { type: 'button', className: btn, textContent: 'Close', onclick: () => box.close() })),
    el('p', { textContent: `You have ${running}. Your settings and your own changes stay, and nothing changes until you accept it on GitHub.` }),
    back && isNewer(LISTED, to) ? el('p', { textContent: `Version ${to} doesn’t have this list yet. To come back later, do the same steps and leave Version empty.` }) : null,
    el('h3', { textContent: back ? 'What you would lose' : 'What is new' }),
    ...news.slice(0, 1).flatMap(part), older.length ? el('details', {}, el('summary', { textContent: back ? `Also added since ${to}` : `Also new since ${running}` }), ...older.flatMap(part)) : null,
    el('p', {}, link(`${PROJECT}/releases/tag/v${to}`, `Version ${to} on GitHub`)),
    el('h3', { textContent: 'Do it yourself on GitHub' }),
    el('ol', {}, ...stepsTo(to, running, told.version).map(s => el('li', { textContent: s }))),
    to === told.version ? null : el('p', {}, 'No box for Version? ', link(`${guide}#choose-a-version`, 'Renew that file in your copy once'), '.'),
    el('p', {}, link(guide, 'The guide'), ' has pictures, the steps for Docker, and how to undo an update.'),
    el('h3', { textContent: 'Or let an AI assistant do it' }),
    el('p', { textContent: 'Use one that can work on your GitHub copy, such as Claude Code. Copy this text and paste it there.' }),
    prompt, el('div', { className: 'update-copy' }, copy, said))
  document.body.append(box); box.showModal(); box.scrollTop = 0
}

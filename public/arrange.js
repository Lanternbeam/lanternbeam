// Choosing and placing the widgets of the dashboard, in Settings of every look. What a move means is worked out in widgets.js.
// `ui` is what a page lends: el, icon, titled (the name in this look), here (does this home have it), now (the choice), keep(next), sure, and tabs(): [id, name, icon] of each page that Quick access can open, and room(): the height of the dashboard, or null where it scrolls, and own: make(id), drop(id) and share(id) for the widgets someone made, and boss(), whether this person may share. sets: whether this look has widgets of its own, and the nights, see layouts.js.
import { fit, MOST, PLACES, pressTab, put, quickTabs, sideName, shown, step, tooLong, whole, WIDGETS } from './widgets.js'

const FIXED = { left: 'Home & Security', middle: 'The picture and the commands' }
export const arrangeState = (now, here) => { const n = Object.values(shown(now, here)).flat().length; return `${n} ${n === 1 ? 'widget' : 'widgets'}` }

export function arrangePage(ui) {
  const by = new Map(WIDGETS.map(w => [w.id, w])), { el, icon, here } = ui, all = whole(ui.now(), here), seen = shown(ui.now(), here), box = el('div', { className: 'board-page' })
  const spare = WIDGETS.filter(w => !seen.left.includes(w.id) && !seen.middle.includes(w.id) && !seen.right.includes(w.id)), ready = spare.filter(w => here(w.id)), missing = spare.filter(w => !here(w.id))
  const room = ui.room(), fits = Object.fromEntries(PLACES.map(([p]) => [p, fit(p, seen[p], room)])), left = PLACES.filter(([p]) => fits[p].out.length)
  const trouble = el('p', { className: 'too-long', role: 'alert', hidden: !left.length, textContent: left.map(([p]) => `${sideName(p)} is too long for this screen, so ${fits[p].out.map(id => by.get(id).name).join(' and ')} can’t be shown here.`).join(' ') })
  // A change that doesn't fit isn't made, and the page says which side is too long.
  const refused = next => {
    const side = tooLong(seen, shown(next, here), room); if (!side) return false
    trouble.textContent = `${sideName(side)} is too long for that. Take a widget away there first, or choose another place.`; trouble.hidden = false
    for (const s of box.querySelectorAll('.board > section')) s.classList.toggle('full', s.classList.contains(`board-${side}`)); trouble.scrollIntoView({ block: 'center' }); return true
  }
  // The page is drawn again after each change, so the button that was pressed gets its place back, or the one beside it when that can't be pressed any more.
  const change = (next, id, part) => { if (refused(next)) return; ui.keep(next); const line = document.querySelector(`.board-page [data-widget="${id}"]`), at = line?.querySelector(part); (at && !at.disabled ? at : line?.querySelector('button:enabled, select'))?.focus({ preventScroll: true }); line?.scrollIntoView({ block: 'nearest' }) }
  const button = (part, sign, label, press, off) => el('button', { type: 'button', className: `btn ${part}`, textContent: sign, 'aria-label': label, disabled: !!off, onclick: press })
  const line = (id, place, i, list) => {
    const w = by.get(id), where = el('select', { 'aria-label': `Place of ${w.name}`, onchange: () => { const to = where.value; where.value = place; change(put(all, id, to), id, 'select') } }, PLACES.map(([p, name]) => el('option', { value: p, textContent: name, selected: p === place })))
    const node = el('li', { className: 'widget' }, el('div', {}, icon(w.icon), el('span', {}, el('b', {}, ui.titled(w.name)), fits[place].out.includes(id) ? el('small', { className: 'left-out', textContent: 'No room on this screen' }) : null)),
      el('div', {}, where, button('up', '↑', `Move ${w.name} up`, () => change(step(all, id, -1, here), id, '.up'), i === 0), button('down', '↓', `Move ${w.name} down`, () => change(step(all, id, 1, here), id, '.down'), i === list.length - 1), button('gone', '×', `Remove ${w.name}`, () => change(put(all, id, 'off'), id, '.adds'))))
    return held(node, id)
  }
  const held = (node, id) => { node.dataset.widget = id; node.firstChild.prepend(grip(ui, box, node, (place, before) => change(put(all, id, place, before), id, 'select'))); return node }
  const columns = PLACES.map(([place, name]) => {
    const list = el('ol', {}, seen[place].map((id, i, l) => line(id, place, i, l))); list.dataset.place = place
    return el('section', { className: `board-${place}${fits[place].out.length ? ' full' : ''}` }, el('h3', { textContent: name }), FIXED[place] ? el('p', { className: 'stays' }, el('b', { textContent: FIXED[place] }), el('small', { textContent: 'Always here' })) : null, list)
  })
  const off = el('ul', { className: 'spare' }, ready.map(w => held(el('li', { className: 'widget' }, el('div', {}, icon(w.icon), el('span', {}, el('b', {}, ui.titled(w.name)), el('small', { textContent: w.about })), el('button', { type: 'button', className: 'btn adds', textContent: 'Add', 'aria-label': `Add ${w.name}`, onclick: () => change(put(all, w.id, w.to || w.at), w.id, 'select') }))), w.id))); off.dataset.place = 'off'
  box.append(...[el('p', { className: 'soft', textContent: 'Drag a widget by its dots, or use its buttons. This is your own dashboard: it is the same on each of your devices, and nobody else’s changes. On a phone the middle comes first, then left, then right.' }), setsPart(ui),
    el('p', { className: 'soft', textContent: room ? 'The dashboard stays as high as the screen, so each side holds what fits on it.' : 'The dashboard scrolls on this screen, so everything fits. On a computer, or a tablet on its side, it stays as high as the screen: a side that is too long leaves out its last widgets there and says so.' }), trouble,
    el('div', { className: 'board' }, columns),
    Object.values(seen).flat().includes('quick') ? quickPart(ui, all) : null,
    el('h3', { textContent: 'More widgets' }), ready.length ? null : el('p', { className: 'soft', textContent: 'All widgets for this home are on your dashboard.' }), off,
    missing.length ? el('details', {}, el('summary', { textContent: `Widgets this home can’t show yet (${missing.length})` }), el('ul', {}, missing.map(w => el('li', { className: 'row' }, el('span', {}, el('b', {}, ui.titled(w.name)), el('small', { textContent: w.needs || w.about })))))) : null].filter(Boolean))
  box.append(ownPart(ui))
  if (ui.now()) box.append(el('button', { type: 'button', className: 'btn usual', textContent: 'Usual dashboard', onclick: async () => { if (await ui.sure(`Go back to the usual dashboard${ui.sets.night() ? ` for the ${ui.sets.part()}` : ''}${ui.sets.own() ? ` in ${ui.sets.theme()}` : ''}? Your own is forgotten.`, 'Yes')) ui.keep(null) } }))
  return box
}

// Whether this look has widgets of its own, whether the nights differ, and which of the two is being arranged.
function setsPart({ el, sets, sure }) {
  const own = sets.own(), night = sets.night(), sun = sets.sun(), part = sets.part(), theme = sets.theme(), at = sun?.at?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const again = name => document.querySelector(`.sets-part [aria-label="${name}"]`)?.focus({ preventScroll: true })
  const row = (name, about, on, press, off) => el('li', { className: 'row' }, el('span', {}, el('b', { textContent: name }), el('small', { textContent: about })), sets.flip(name, on, async () => { await press(); again(name) }, off))
  const mine = `Own widgets for ${theme}`, dark = 'Other widgets at night'
  return el('section', { className: 'sets-part', 'aria-label': 'Where and when these widgets count' }, el('ul', {},
    sets.alone() ? null : row(mine, own ? `What you change here is only for ${theme}.` : 'Every theme has the same widgets now. Turn this on to choose others for this one.', own, async () => { if (!own || await sure(`Use the same widgets as the other themes again? Those you chose for ${theme} are forgotten.`, 'Yes')) sets.setOwn(!own) }),
    row(dark, sun ? `They show from sunset to sunrise.${at ? ` The sun ${sun.night ? 'rises' : 'sets'} at ${at}.` : ''}` : 'Needs the Sun integration, which Home Assistant normally has.', night, async () => { if (!night || await sure('Use the same widgets by day and by night again? Those for the night are forgotten.', 'Yes')) sets.setNight(!night) }, !sun && !night)),
    night ? el('div', { className: 'seg', role: 'group', 'aria-label': 'Which widgets you arrange' }, [['day', 'By day'], ['night', 'By night']].map(([id, words]) => el('button', { type: 'button', textContent: words, 'aria-label': words, 'aria-pressed': String(id === part), onclick: () => { sets.show(id); again(words) } }))) : null,
    night ? el('p', { className: 'soft', textContent: `Below are the widgets for the ${part}.${sun ? ` It is ${sun.night ? 'night' : 'day'} now${sun.night === (part === 'night') ? '' : ', so you don’t see them on the dashboard yet'}.` : ''}` }) : null)
}

// Which pages Quick access opens. They stand in the order they were pressed, which the numbers show.
function quickPart(ui, all) {
  const { el, icon } = ui, tabs = ui.tabs(), has = id => tabs.some(t => t[0] === id), on = quickTabs(ui.now(), has)
  const press = id => { ui.keep(pressTab(ui.now(), all, id, has)); document.querySelector(`.board-page [data-tab="${id}"]`)?.focus({ preventScroll: true }) }
  return el('section', { className: 'quick-part', 'aria-label': 'Buttons in Quick access' }, el('h3', {}, ui.titled('Quick access')),
    el('p', { className: 'soft', textContent: `Choose the tabs it opens, up to ${MOST}. They stand in the order you press them.` }),
    el('div', { className: 'seg' }, tabs.map(([id, name, sign]) => {
      const at = on.indexOf(id), node = el('button', { type: 'button', 'aria-label': at < 0 ? name : `${name}, number ${at + 1}`, 'aria-pressed': String(at >= 0), disabled: at < 0 ? on.length >= MOST : on.length < 2, onclick: () => press(id) }, icon(sign), el('span', { textContent: name }), at < 0 ? '' : el('i', { textContent: String(at + 1) }))
      node.dataset.tab = id; return node
    })))
}

// The widgets that this person made with Claude. They are added and moved like any other; here they are made, changed and deleted.
function ownPart({ el, icon, own }) {
  const mine = WIDGETS.filter(w => w.own === 'pasted' || w.own === 'shared' && own.boss()), act = (w, words, press) => el('button', { type: 'button', className: 'btn', textContent: words, 'aria-label': `${words}: ${w.name}`, onclick: () => press(w.id) })
  return el('section', { className: 'own-part', 'aria-label': 'Your own widgets' }, el('h3', { textContent: 'Your own widgets' }),
    el('p', { className: 'soft', textContent: 'Say what you want to see, and Claude writes the widget. You paste it here, and it stands under More widgets, ready to add.' + (own.boss() ? ' Share one, and everyone who signs in here can add it too.' : '') }),
    mine.length ? el('ul', {}, mine.map(w => el('li', { className: 'widget' }, el('div', {}, icon(w.icon), el('span', {}, el('b', { textContent: w.name }), own.boss() ? el('small', { textContent: w.own === 'shared' ? 'For everyone' : 'Only for you' }) : null)), el('div', {}, own.boss() ? act(w, w.own === 'shared' ? 'Stop sharing' : 'Share with everyone', own.share) : null, act(w, 'Change', own.make), act(w, 'Delete', own.drop))))) : '',
    el('button', { type: 'button', className: 'btn go make', textContent: 'Make a widget with Claude', onclick: () => own.make() }))
}

// A handle to drag a widget by, with a mouse, a pen or a finger. The widget itself stays in its list until it is let go, because an iPhone ends the drag when what was touched leaves the page. A gap shows where it will go.
function grip(ui, box, node, drop) {
  const handle = ui.el('span', { className: 'grip', 'aria-hidden': 'true', textContent: '⠿' }), gap = ui.el('li', { className: 'gap' }); let from = null, last = null, timer = 0
  const lists = () => [...box.querySelectorAll('[data-place]')]
  function follow() {
    const { x, y } = last
    // The column under the finger, or the nearest one. A list may be empty, so its whole section counts.
    const area = l => (l.closest('.board > section') || l).getBoundingClientRect(), far = r => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)), to = lists().reduce((a, b) => far(area(b)) < far(area(a)) ? b : a)
    const others = [...to.children].filter(n => n !== node && n !== gap), wide = to.dataset.place === 'off', next = others.find(n => { const r = n.getBoundingClientRect(); return wide ? y < r.top || y < r.bottom && x < r.left + r.width / 2 : y < r.top + r.height / 2 }) || null
    if (gap.parentElement !== to || gap.nextElementSibling !== next) to.insertBefore(gap, next)
    node.style.translate = '0 0'; const r = handle.getBoundingClientRect(); node.style.translate = `${x - r.left - r.width / 2}px ${y - r.top - r.height / 2}px`
  }
  // Near the edge of the page, it scrolls along, also while the finger is still.
  function roll() { const title = node.closest('.sheet')?.querySelector('header')?.getBoundingClientRect().bottom ?? 0, edge = last.y < Math.min(200, Math.max(120, title + 40)) ? -12 : last.y > innerHeight - 130 ? 12 : 0; if (!edge) return; node.closest('main')?.scrollBy(0, edge); scrollBy(0, edge); follow() }
  handle.addEventListener('pointerdown', e => { if (e.button || from) return; e.preventDefault(); from = node.parentElement; last = { x: e.clientX, y: e.clientY }; handle.setPointerCapture(e.pointerId); node.classList.add('held'); box.classList.add('dragging'); timer = setInterval(roll, 16) })
  handle.addEventListener('pointermove', e => { if (!from) return; last = { x: e.clientX, y: e.clientY }; follow() })
  const end = ok => () => {
    if (!from) return
    clearInterval(timer); from = null; node.style.translate = ''; node.classList.remove('held'); box.classList.remove('dragging'); const to = gap.parentElement, next = gap.nextElementSibling, still = gap.previousElementSibling === node || next === node; const before = next?.dataset.widget ?? null; gap.remove()
    if (ok && to && !(still && to === node.parentElement)) drop(to.dataset.place, before)
  }
  handle.addEventListener('pointerup', end(true)); handle.addEventListener('pointercancel', end(false)); return handle
}

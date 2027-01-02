// Sections that open and close, for the Settings of every look, and the rooms on the Lights page. They start closed, and each browser remembers which ones were left open.
const KEY = 'settings-open', MOST = 200
export function readOpen(store) {
  try { const list = JSON.parse(store.getItem(KEY)); return Array.isArray(list) ? list.filter(id => typeof id === 'string').slice(-MOST) : [] } catch { return [] }
}
export const withFold = (list, id, open) => [...list.filter(x => x !== id), ...open ? [id] : []].slice(-MOST)

// Kept here too, because a browser may refuse to store anything.
let now = null
const opened = () => now ??= readOpen(globalThis.localStorage)
export const isOpen = id => opened().includes(id)
export function setFold(id, open) {
  if (opened().includes(id) === open) return
  now = withFold(now, id, open); try { localStorage.setItem(KEY, JSON.stringify(now)) } catch { /* it still works until the page is closed */ }
}
// A page is drawn again after each change, so a section asks here whether it was open. A press is noted at once, before the browser says toggle, which it also says when its search opens one. `state` says in a few words what is chosen inside. One inside another is a `part`.
export function fold(el, { id, title, state = '', part = false }, ...kids) {
  const box = el('details', { className: part ? 'fold part' : 'fold', open: opened().includes(id), ontoggle: () => setFold(id, box.open) },
    el('summary', { onclick: () => setFold(id, !box.open) }, el('span', { className: 'fold-top' }, el(part ? 'h3' : 'h2', {}, el('span', { textContent: title })), state ? el('small', { textContent: state }) : null)), el('div', { className: 'fold-in' }, ...kids))
  return box
}
export const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`

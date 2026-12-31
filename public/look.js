// The two looks of this page: Original, and a second one for tablets and computers in /command/. Each browser remembers its own choice, and one sign-in works for both.
const KEY = 'look'
export const NAME = 'JARVIS'
// The custom folder can give the second look another name, or leave it out: see docs/customize.md. null when it is left out.
export const nameFrom = mine => { if (mine?.command === false) return null; const name = mine?.command?.name; return typeof name === 'string' && name.trim() ? name.trim().slice(0, 20) : NAME }
// It needs more room than a phone has, in either direction.
export const fits = screen => Math.min(screen.width, screen.height) >= 600
export const wants = (store, screen) => store.getItem(KEY) === 'command' && fits(screen)
export const about = name => `Only changes what this browser shows. ${name} is made for tablets and computers.`
export const address = look => look === 'command' ? '/command/' : '/'
export function pick(look, hash = '') { localStorage.setItem(KEY, look); location.replace(address(look) + hash) }
// Two buttons, the current one pressed. Both pages have a style for `seg`.
export const lookButtons = (el, now, name) => el('div', { className: 'seg look-pick', role: 'group', 'aria-label': 'What this page looks like' }, ...[['original', 'Original'], ['command', name]].map(([look, label]) => el('button', { type: 'button', textContent: label, 'aria-pressed': String(look === now), onclick: () => { if (look !== now) pick(look) } })))

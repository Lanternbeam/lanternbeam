// The two looks of this page: Original, and a second one in /command/. Each browser remembers its own choice, and one sign-in works for both.
const KEY = 'look'
export const NAME = 'JARVIS'
// The custom folder can give the second look another name, or leave it out: see docs/customize.md. null when it is left out.
export const nameFrom = mine => { if (mine?.command === false) return null; const name = mine?.command?.name; return typeof name === 'string' && name.trim() ? name.trim().slice(0, 20) : NAME }
export const wants = store => store.getItem(KEY) === 'command'
export const about = name => `Only changes what this browser shows. ${name} works everywhere and shows the most at once on a tablet or computer.`
export const address = look => look === 'command' ? '/command/' : '/'
export function pick(look, hash = '') { localStorage.setItem(KEY, look); location.replace(address(look) + hash) }
// Two buttons, the current one pressed. Both pages have a style for `seg`.
export const lookButtons = (el, now, name) => el('div', { className: 'seg look-pick', role: 'group', 'aria-label': 'What this page looks like' }, ...[['original', 'Original'], ['command', name]].map(([look, label]) => el('button', { type: 'button', textContent: label, 'aria-pressed': String(look === now), onclick: () => { if (look !== now) pick(look) } })))

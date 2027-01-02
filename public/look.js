// The looks of this page: Lanternbeam, which everyone starts with and the code calls `original`, JARVIS, Wizard and Galaxy. They are one page in four skins. Each browser remembers its own choice, and one sign-in works for all.
const KEY = 'look'
const HOMES = { original: '/', command: '/command/', wizard: '/wizard/', galaxy: '/galaxy/' }, NAMES = { command: 'JARVIS', wizard: 'Wizard', galaxy: 'Galaxy' }
// What can be chosen, as [look, name]. The custom folder can give JARVIS, Wizard and Galaxy another name or leave them out: see docs/customize.md.
// A home that left JARVIS out before the others existed wanted one look for everyone, so it gets Wizard or Galaxy only when it asks for it.
export function looksFrom(mine) {
  const named = look => { const own = mine?.[look]; if (own === false || look !== 'command' && own === undefined && mine?.command === false) return []; const name = own?.name; return [[look, typeof name === 'string' && name.trim() ? name.trim().slice(0, 20) : NAMES[look]]] }
  return [['original', 'Lanternbeam'], ...named('command'), ...named('wizard'), ...named('galaxy')]
}
export const nameOf = (looks, look) => looks.find(([id]) => id === look)?.[1] || null
export const isUsual = (look, name) => NAMES[look] === name
// The chosen look, when it isn't Lanternbeam.
export const wants = store => { const look = store.getItem(KEY); return look !== 'original' && Object.hasOwn(HOMES, look ?? '') ? look : null }
export const about = looks => `Only changes what this browser shows. ${looks.slice(1).map(([, name]) => name).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${looks.length > 2 ? 'work everywhere and show' : 'works everywhere and shows'} the most at once on a tablet or computer.`
export const address = look => HOMES[look] || '/'
export function pick(look, hash = '') { localStorage.setItem(KEY, look); location.replace(address(look) + hash) }
// One button for each, the current one pressed. Every page has a style for `seg`.
export const lookButtons = (el, now, looks) => el('div', { className: 'seg look-pick', role: 'group', 'aria-label': 'What this page looks like' }, ...looks.map(([look, label]) => el('button', { type: 'button', textContent: label, 'aria-pressed': String(look === now), onclick: () => { if (look !== now) pick(look) } })))

// What the Themes widget offers. A page with a choice of its own says so in the custom folder: `themes` with now, list as [id, name] and pick(id).
export function themesFrom(mine, now, looks) {
  const own = mine?.themes, list = (Array.isArray(own?.list) ? own.list : []).filter(t => Array.isArray(t) && typeof t[0] === 'string' && typeof t[1] === 'string' && t[1].trim()).slice(0, 8).map(([id, name]) => [id, name.trim().slice(0, 20)])
  return list.length && typeof own.pick === 'function' ? { now: own.now, list, pick: own.pick } : { now, list: looks, pick: id => pick(id) }
}

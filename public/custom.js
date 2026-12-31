// Runs what someone added in the custom folder, so that a mistake there shows a message instead of breaking the page. What `home` offers is a promise to them: add to it, but don't change or remove anything.
const ID = /^[a-z0-9-]{1,30}$/
export const tabsOf = mine => (Array.isArray(mine?.tabs) ? mine.tabs : []).filter(t => typeof t?.id === 'string' && ID.test(t.id) && typeof t.name === 'string' && typeof t.draw === 'function')
export const cardsOf = mine => (Array.isArray(mine?.cards) ? mine.cards : []).filter(c => typeof c === 'function')

// What the Settings tab begins with. Only complete and known choices are taken.
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(x => typeof x === 'string')
export function startOf(mine) {
  const s = mine?.start || {}, out = {}
  if (typeof s.name === 'string') out.name = s.name.slice(0, 40)
  if (Array.isArray(s.links)) out.links = s.links.filter(l => typeof l?.name === 'string' && l.name && /^https?:\/\//.test(l.url)).slice(0, 5).map(l => ({ name: l.name.slice(0, 30), url: l.url }))
  if (Array.isArray(s.off)) out.off = s.off.filter(x => ['bambu', 'sleep', 'solar', 'fridge'].includes(x))
  for (const k of ['plugs', 'right']) if (isMap(s[k])) out[k] = s[k]
  if (typeof s.fridge === 'string') out.fridge = s.fridge
  return out
}

export function homeFor({ el, row, readings, painters, states, reg, send, controls }) {
  return {
    el, states, registry: reg, controls,
    panel: (title, ...parts) => el('section', { className: 'panel' }, el('h2', { textContent: title }), ...parts),
    device: (...ids) => el('ul', {}, ...ids.flat().map(id => row(id))),
    reading: (...ids) => readings(ids.flat()),
    call: (id, service, data = {}) => send(id, { domain: service.split('.')[0] }, service.split('.')[1], data),
    // Runs now and after every change. One that fails is stopped.
    live: paint => { let broken = false; painters.push(() => { if (broken) return; try { paint() } catch (e) { broken = true; report(e) } }) },
  }
}
const report = e => setTimeout(() => { throw e })
export function drawn(draw, home, failed) {
  try { return [draw(home)].flat().filter(Boolean) } catch (e) { report(e); return [failed(e)] }
}

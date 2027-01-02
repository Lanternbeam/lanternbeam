// Which arrangement of the dashboard counts: the one for every look or the one of this look, and by day or by night. Each is a layout as in widgets.js. No network or page access, so it can be tested alone.
// What is kept: a layout for every look, with `night` beside it when the nights differ, and `looks` for the looks that someone customized, each with a `night` of its own if wanted. A layout without widgets means the usual places.
import { tidy } from './widgets.js'

const one = v => { const { night, looks, ...rest } = v || {}; return tidy(rest) || {} }
const withNight = v => ({ ...one(v), ...v?.night && typeof v.night === 'object' ? { night: one(v.night) } : {} })
const ownOf = (v, look) => v?.looks && Object.hasOwn(v.looks, look) ? v.looks[look] : null
const setOf = (v, look) => ownOf(v, look) || v || {}
// What is kept may be missing, old or damaged. null is the usual dashboard everywhere.
export function tidyAll(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const out = withNight(v), looks = v.looks && typeof v.looks === 'object' ? Object.entries(v.looks).filter(([id, l]) => /^[a-z0-9]{1,20}$/.test(id) && l && typeof l === 'object' && !Array.isArray(l)).slice(0, 12).map(([id, l]) => [id, withNight(l)]) : []
  if (looks.length) out.looks = Object.fromEntries(looks)
  return Object.keys(out).length ? out : null
}
// The layout to show, or null for the usual one.
export const layoutOf = (v, look, dark) => { const s = setOf(v, look); return tidy(dark && s.night ? one(s.night) : one(s)) }
export const hasOwn = (v, look) => !!ownOf(v, look)
export const hasNight = (v, look) => !!setOf(v, look).night
// Puts a changed set back where it came from.
function keep(v, look, set) {
  if (hasOwn(v, look)) return tidyAll({ ...v, looks: { ...v.looks, [look]: set } })
  return tidyAll({ ...set, ...v?.looks ? { looks: v.looks } : {} })
}
// Changes the layout that layoutOf gives. null puts the usual one back.
export function keepLayout(v, look, dark, layout) {
  const { looks, ...s } = setOf(v, look); if (dark && s.night) return keep(v, look, { ...s, night: layout || {} })
  return keep(v, look, { ...layout || {}, ...s.night ? { night: s.night } : {} })
}
// A look that gets widgets of its own starts with those it has now. Without them, it has those of every look again.
export function setOwn(v, look, on) {
  const { looks: all, ...shared } = v || {}, { [look]: _, ...others } = all || {}
  return tidyAll({ ...shared, looks: on ? { ...others, [look]: ownOf(v, look) || shared } : others })
}
// The night starts as a copy of the day. Without it, the day counts at night too.
export function setNight(v, look, on) { const { looks, night, ...day } = setOf(v, look); return keep(v, look, on ? { ...day, night: night || day } : day) }
// Every layout in it, to find or replace a widget everywhere.
const each = (v, change) => v && tidyAll({ ...change(one(v)), ...v.night ? { night: change(one(v.night)) } : {}, ...v.looks ? { looks: Object.fromEntries(Object.entries(v.looks).map(([id, l]) => [id, each(l, change) || {}])) } : {} })
export function idsIn(v) { const all = new Set(); each(v, l => { for (const p of ['left', 'middle', 'right', 'off']) for (const id of l[p] || []) all.add(id); return l }); return [...all] }
// A widget that is shared, or no longer, gets another id. It stays where this person put it. A tab of Quick access can't have the same name, because the ids of own widgets start with mine- or home-.
export const swapped = (v, from, to) => each(v, l => Object.fromEntries(Object.entries(l).map(([k, ids]) => [k, ids.map(id => id === from ? to : id)])))

// The sun of Home Assistant: whether it is night, and when that changes. null when this home doesn't have it.
export function sunNow(state) {
  if (!['above_horizon', 'below_horizon'].includes(state?.state)) return null
  const night = state.state === 'below_horizon', at = new Date(state.attributes?.[night ? 'next_rising' : 'next_setting'])
  return { night, at: Number.isNaN(+at) ? null : at }
}

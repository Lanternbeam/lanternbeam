// The widgets of the dashboard, and where someone put them. The picture with the commands and Home & Security always stay, so they aren't in the list. No network or page access, so it can be tested alone.

// Where Home Assistant keeps it, with the account of the person, so it is the same on each of their devices. layouts.js says which one counts in this look and at this hour.
export const KEY = 'lanternbeam-dashboard'
export const PLACES = [['left', 'Left'], ['middle', 'Middle'], ['right', 'Right']]
// at: where it stands until someone chooses; without one it waits in Settings. to: where it goes when it is added. needs: what is missing when a home doesn't have it. tall: the pixels it takes at least, and when its column is drawn smaller to make everything fit. The order here is the usual order.
export const WIDGETS = [
  { id: 'today', tall: [124, 108], name: 'Today', icon: 'calendar', at: 'left', about: 'What is on the calendar today.', needs: 'The calendar is off. An administrator turns it on here in Settings.' },
  { id: 'security', tall: [164, 120], name: 'Security', icon: 'shield-check', at: 'left', about: 'The door lock and the last motion.' },
  { id: 'quick', tall: [128, 96], name: 'Quick access', icon: 'layout-grid', at: 'middle', about: 'Buttons to the pages you use most.' },
  { id: 'weather', tall: [136, 96], name: 'Weather', icon: 'cloud', at: 'right', about: 'The weather now.' },
  { id: 'climate', tall: [122, 100], name: 'Climate', icon: 'thermometer', at: 'right', about: 'Inside, outside and humidity.' },
  { id: 'ai', tall: [122, 98], name: 'Power at the plugs', icon: 'plug', at: 'right', about: 'The plugs that use the most power.', needs: 'Needs a smart plug that measures power.' },
  { id: 'studio', tall: [164, 126], name: 'Bambu Lab', icon: 'box', at: 'right', about: 'What each printer is doing.', needs: 'Needs a Bambu Lab printer in Home Assistant.' },
  { id: 'energy', tall: [140, 112], name: 'Energy & Solar', icon: 'zap', at: 'right', about: 'Solar power today and what the home uses.', needs: 'Needs Enphase solar in Home Assistant.' },
  { id: 'themes', tall: [128, 96], name: 'Themes', icon: 'palette', to: 'middle', about: 'Changes how this page looks, with one press.', needs: 'This page has only one theme.' },
  { id: 'recent', tall: [180, 120], name: 'Motion', icon: 'activity', to: 'right', about: 'Rooms where something moved in the last 15 minutes.' },
  { id: 'clock', tall: [128, 92], name: 'Clock', icon: 'clock', to: 'left', about: 'The time and the date, large enough to read from across the room.' },
  { id: 'forecast', tall: [164, 138], name: 'Forecast', icon: 'cloud-sun', to: 'right', about: 'The next five days.', needs: 'Needs a weather integration that gives a forecast.' },
  { id: 'bulbs', tall: [180, 120], name: 'Lights by room', icon: 'lightbulb', to: 'left', about: 'A switch for the lights of each room.', needs: 'Needs a light in Home Assistant.' },
  { id: 'warmth', tall: [180, 120], name: 'Room temperatures', icon: 'gauge', to: 'right', about: 'Each room with a sensor.', needs: 'Needs a temperature sensor in a room.' },
  { id: 'scenes', tall: [112, 92], name: 'Scenes', icon: 'sparkles', to: 'middle', about: 'A button for each scene, such as Movie night.', needs: 'Needs a scene in Home Assistant, and an account that may control things.' },
  { id: 'watch', tall: [230, 170], name: 'Cameras with motion', icon: 'cctv', to: 'middle', about: 'Live video of up to two cameras that saw something in the last 10 minutes.', needs: 'Needs a camera that reports motion to Home Assistant.' },
  { id: 'todo', tall: [180, 120], name: 'To-do lists', icon: 'list-checks', to: 'left', about: 'What is still open on your shopping and to-do lists. Press one when it is done.', needs: 'Needs a to-do list in Home Assistant.' },
  { id: 'night', tall: [128, 106], name: 'Last night’s sleep', icon: 'bed', to: 'left', about: 'Sleep score and hours for each side of the bed.', needs: 'Needs a Sleep Number bed in Home Assistant.' },
]
// The buttons of Quick access until someone chooses: the first four of these that the home has. MOST is what fits in one row.
const QUICK = ['devices', 'lights', 'security', 'map', 'insights', 'settings']
export const MOST = 4
// For a page whose panels differ from these: names the list it uses instead. Called once, before the page is drawn.
export function usual(list) { WIDGETS.splice(0, WIDGETS.length, ...list); tall.clear(); for (const w of list) tall.set(w.id, w.tall) }
// Takes the widgets people added themselves into the list, in the place of those that were there before. See ownwidgets.js.
export function setOwn(list) { const rest = WIDGETS.filter(w => !w.own); for (const w of WIDGETS) if (w.own) tall.delete(w.id); WIDGETS.splice(0, WIDGETS.length, ...rest, ...list); for (const w of list) tall.set(w.id, w.tall) }
const ALL = [...PLACES.map(([id]) => id), 'off'], SHORT = 3
const tabs = v => v.filter(x => typeof x === 'string' && /^[\w-]{1,60}$/.test(x)).slice(0, 40)
const names = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 100) : []

// What is kept may be missing, old or damaged. null means the usual places. A widget this version doesn't know, from a newer one in another look, keeps its place.
export function tidy(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const seen = new Set(), out = Object.fromEntries(ALL.map(p => [p, names(v[p]).filter(id => !seen.has(id) && seen.add(id))]))
  if (Array.isArray(v.quick)) out.quick = [...new Set(tabs(v.quick))]
  return seen.size || out.quick ? out : null
}
// The choice of buttons goes along with every move.
const also = v => v?.quick ? { quick: v.quick } : {}
// Every widget in its place, also those this home doesn't have. `here` says which it has. One that came with an update goes to its usual place, or waits in Settings, as one does that only some looks have (`some`). Recent motion fills a right column that would be short.
export function whole(layout, here, list = WIDGETS) {
  const out = { ...Object.fromEntries(ALL.map(p => [p, [...layout?.[p] || []]])), ...also(layout) }, known = new Set(ALL.flatMap(p => out[p]))
  for (const w of list) if (!known.has(w.id)) out[!layout && w.id === 'recent' && out.right.filter(here).length < SHORT ? 'right' : layout && w.some ? 'off' : w.at || 'off'].push(w.id)
  return out
}
// What is on the page: known widgets that this home has.
export function shown(layout, here, list = WIDGETS) {
  const all = whole(layout, here, list), ids = new Set(list.map(w => w.id))
  return Object.fromEntries(PLACES.map(([p]) => [p, all[p].filter(id => ids.has(id) && here(id))]))
}
// Puts a widget in a place, before another one or at its end. 'off' takes it from the dashboard.
export function put(all, id, place, before = null) {
  const out = { ...Object.fromEntries(ALL.map(p => [p, all[p].filter(x => x !== id)])), ...also(all) }, at = before === null ? -1 : out[place].indexOf(before)
  out[place].splice(at < 0 ? out[place].length : at, 0, id); return out
}
// One step up or down past the next widget that can be seen. Those this home doesn't have are passed over.
export function step(all, id, by, here) {
  const place = ALL.find(p => all[p].includes(id)), seen = all[place].filter(x => x === id || here(x)), other = seen[seen.indexOf(id) + by]; if (!other) return all
  return put(all, id, place, by < 0 ? other : all[place][all[place].indexOf(other) + 1] ?? null)
}

// The pages that Quick access opens, in order. `here` says which tabs this look and this home have. Chosen ones that are missing here keep their place for another look.
export function quickTabs(layout, here) { const mine = (layout?.quick || []).filter(here); return (mine.length ? mine : QUICK.filter(here)).slice(0, MOST) }
// Takes a page out, or adds it at the end. One always stays, because an empty widget can be removed instead, and there is room for MOST.
export function pressTab(layout, all, id, here) {
  const now = quickTabs(layout, here), away = (layout?.quick || []).filter(x => !here(x)), on = now.includes(id)
  return (on ? now.length < 2 : now.length >= MOST) ? all : { ...all, quick: [...on ? now.filter(x => x !== id) : [...now, id], ...away] }
}

// ---- What fits ----
// The dashboard never scrolls on a computer or a tablet on its side, so the height of the screen says how much a column can hold. What always stays there counts too. A phone scrolls: there the height is null and everything fits.
const GAP = 12, STAYS = { left: [350, 310], middle: [400, 350], right: [0, 0] }, tall = new Map(WIDGETS.map(w => [w.id, w.tall]))
export const tallOf = id => tall.get(id)
const need = (place, ids, small) => [STAYS[place][small], ...ids.map(id => tallOf(id)[small])].filter(Boolean).reduce((sum, h) => sum + h + GAP, -GAP)
// Which widgets of a column are drawn, whether smaller, and which are left out because they no longer fit. The last ones go first.
export function fit(place, ids, height) {
  if (!height || need(place, ids, 0) <= height) return { small: false, ids, out: [] }
  let n = ids.length; while (n && need(place, ids.slice(0, n), 1) > height) n--
  return { small: true, ids: ids.slice(0, n), out: ids.slice(n) }
}
// The column that a change makes too long, or ''. One that was too long already may become shorter.
export function tooLong(was, next, height) {
  return height && PLACES.map(([p]) => p).find(p => { const now = need(p, next[p], 1); return now > height && now > need(p, was[p], 1) }) || ''
}
export const sideName = place => place === 'middle' ? 'The middle' : `The ${place} side`

// ---- What the newer widgets show ----
// The coming days from a weather entity's forecast. Some services give day and night apart, and then the night has the low.
export function days(forecast, type, now = new Date(), most = 5) {
  const list = (Array.isArray(forecast) ? forecast : []).map(f => ({ at: Date.parse(f?.datetime), f })).filter(x => Number.isFinite(x.at)), day = t => new Date(t).toDateString(), num = v => Number.isFinite(v) ? v : null, out = [], start = +new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const by = new Map(); for (const x of list) if (x.at >= start) by.set(day(x.at), [...by.get(day(x.at)) || [], x])
  for (const rows of by.values()) {
    const bright = rows.find(x => x.f.is_daytime !== false), dark = type === 'twice_daily' ? rows.find(x => x.f.is_daytime === false) : null, one = bright || dark
    out.push({ at: one.at, sky: one.f.condition || '', high: bright ? num(bright.f.temperature) : null, low: dark ? num(dark.f.temperature) : num(one.f.templow), rain: rows.reduce((n, x) => num(x.f.precipitation_probability) === null ? n : Math.max(n ?? 0, x.f.precipitation_probability), null) })
  }
  return out.slice(0, most)
}
// Which kind of forecast a weather entity has, the best first.
export const forecastType = s => { const has = s?.attributes?.supported_features || 0; return has & 1 ? 'daily' : has & 4 ? 'twice_daily' : null }
export const openItems = items => (Array.isArray(items) ? items : []).filter(i => i && i.status !== 'completed' && i.summary)

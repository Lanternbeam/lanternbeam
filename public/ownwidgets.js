// Widgets that people add themselves. Two kinds: a small file that Claude writes and someone pastes in Settings, which only names devices and how to show them and never holds code, and the code in public/custom. No network or page access, so it can be tested alone.

// Pasted ones are kept by Home Assistant with the person's account, like the places.
export const KEY = 'lanternbeam-own-widgets'
export const MOST_OWN = 20, MOST_PARTS = 12
export const SIZES = { small: [130, 104], medium: [190, 150], large: [290, 220] }
export const SIGNS = ['house', 'lightbulb', 'thermometer', 'lock', 'cctv', 'cloud', 'shield-check', 'wifi', 'zap', 'gauge', 'solar-panel', 'door-closed', 'sun', 'moon', 'wind', 'activity', 'map-pin', 'printer', 'users', 'plug', 'globe', 'refrigerator', 'calendar', 'clock', 'sparkles', 'list-checks', 'bed', 'box', 'puzzle']
const PLACES = ['left', 'middle', 'right'], ID = /^[a-z_]+\.[a-z0-9_]+$/, RUNS = ['scene', 'script', 'button', 'input_button']
const words = (v, most) => typeof v === 'string' ? v.trim().slice(0, most) : ''
const domain = id => id.split('.')[0]

// What each kind of part needs. Gives the part with only what belongs to it, or says what is wrong.
const NEEDS = {
  value: p => ({ id: p.id }), big: p => ({ id: p.id }), control: p => ({ id: p.id }),
  bar: p => { const min = p.min ?? 0, max = p.max ?? 100; return Number.isFinite(min) && Number.isFinite(max) && max > min ? { id: p.id, min, max } : 'needs max to be a number above min' },
  chart: p => domain(p.id) !== 'sensor' ? 'needs a sensor' : { id: p.id, hours: Math.min(48, Math.max(1, Number(p.hours) || 24)) },
  camera: p => domain(p.id) === 'camera' ? { id: p.id } : 'needs a camera',
  button: p => RUNS.includes(domain(p.id)) ? { id: p.id } : 'needs a scene, a script or a button',
  text: p => words(p.text, 300) ? { text: words(p.text, 300) } : 'needs a text',
  days: p => /^\d{4}-\d\d-\d\d$/.test(p.date) && !Number.isNaN(+new Date(`${p.date}T12:00`)) ? { date: p.date } : 'needs a date such as 2027-07-04',
}
export const SHOWS = Object.keys(NEEDS)
// The height each part needs, roomy and drawn smaller, as measured on the page. Nothing of a widget is hidden below its edge: one that doesn't fit is refused like any other.
const HEIGHT = { value: [44, 36], days: [44, 36], big: [64, 48], bar: [48, 42], chart: [92, 72], camera: [130, 100], button: [54, 54] }, WIDE = ['light', 'climate', 'cover', 'fan', 'media_player', 'humidifier', 'water_heater', 'valve']
function heightOf(p, small) {
  if (p.show === 'control') return WIDE.includes(domain(p.id)) ? 104 : 48
  if (p.show === 'text') return 10 + 21 * Math.ceil(p.text.length / 34)
  return HEIGHT[p.show][small] + (p.show === 'chart' && p.name ? 18 : 0)
}
export const tallFor = w => [56, 42].map((edge, small) => w.parts.reduce((sum, p) => sum + heightOf(p, small), edge))
function partOf(p) {
  if (!p || typeof p !== 'object') return 'is not complete'
  if (!Object.hasOwn(NEEDS, p.show)) return `has "show": ${JSON.stringify(p.show) ?? 'nothing'}, which this page doesn’t know`
  if (!['text', 'days'].includes(p.show) && !(typeof p.id === 'string' && p.id.length < 120 && ID.test(p.id))) return 'needs the id of a device, such as sensor.porch_temperature'
  const got = NEEDS[p.show](p); if (typeof got === 'string') return got
  const name = words(p.name, 40); return { show: p.show, ...got, ...name ? { name } : {} }
}
// A widget as it is kept, or a sentence that says what to correct.
export function checkWidget(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w) || w.lanternbeam !== 'widget') return 'This is not a widget. The text has to start with { "lanternbeam": "widget".'
  const name = words(w.name, 40); if (!name) return 'The widget has no name.'
  if (!Array.isArray(w.parts) || !w.parts.length) return 'The widget has no parts, so there is nothing to show.'
  if (w.parts.length > MOST_PARTS) return `The widget has ${w.parts.length} parts. ${MOST_PARTS} is the most.`
  const parts = w.parts.map(partOf), bad = parts.findIndex(p => typeof p === 'string'); if (bad >= 0) return `Part ${bad + 1} ${parts[bad]}.`
  return { lanternbeam: 'widget', name, about: words(w.about, 120), icon: SIGNS.includes(w.icon) ? w.icon : 'puzzle', parts }
}
// Reads what someone pasted. Claude may have written something around it, and a phone may have bent the quotes.
export function readPasted(text) {
  const from = text.indexOf('{'), to = text.lastIndexOf('}'); if (from < 0 || to < from) return text.trim() ? 'This is not a widget. Copy the whole answer that starts with { and ends with }.' : 'Paste what Claude gave you first.'
  const raw = text.slice(from, to + 1)
  for (const t of [raw, raw.replace(/[“”]/g, '"')]) try { return checkWidget(JSON.parse(t)) } catch { /* the next way */ }
  return 'The text is damaged or not complete. Ask Claude to check it as JSON, and copy all of it.'
}

// What is kept may be damaged. Each has an id of its own, so its place stays when its name changes. One person's begin with mine-, and those an administrator shared with everyone with home-, so the two never meet.
export const isShared = id => id.startsWith('home-')
export function tidyOwn(v, whose = 'mine') {
  if (!Array.isArray(v)) return null
  const seen = new Set(), out = []; for (const w of v.slice(0, MOST_OWN)) { const good = checkWidget(w); if (typeof good === 'string' || typeof w.id !== 'string' || !new RegExp(`^${whose}-[a-z0-9-]{1,30}$`).test(w.id) || seen.has(w.id)) continue; seen.add(w.id); out.push({ id: w.id, ...good }) }
  return out.length ? out : null
}
const slug = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'widget'
// Adds a widget, or puts it in the place of the one with this id. `taken` are ids that still have a place somewhere.
export function keepOwn(list, widget, id = '', taken = [], whose = 'mine') {
  const all = list || []; if (id) return all.map(w => w.id === id ? { id, ...widget } : w)
  const used = new Set([...all.map(w => w.id), ...taken]), base = `${whose}-${slug(widget.name)}`; let n = 1, now = base; while (used.has(now)) now = `${base}-${++n}`
  return [...all, { id: now, ...widget }]
}
export const dropOwn = (list, id) => { const left = (list || []).filter(w => w.id !== id); return left.length ? left : null }
// How they stand in the list of widgets. They wait in Settings until someone adds them.
export const ownEntries = list => (list || []).map(w => ({ id: w.id, name: w.name, icon: w.icon, to: 'left', tall: tallFor(w), about: w.about || (isShared(w.id) ? 'Shared with everyone here.' : 'Your own widget.'), own: isShared(w.id) ? 'shared' : 'pasted' }))
// A widget that is shared, or no longer, gets another id. It stays where this person put it.
export const swapped = (layout, from, to) => layout && Object.fromEntries(Object.entries(layout).map(([k, ids]) => [k, Array.isArray(ids) ? ids.map(id => id === from ? to : id) : ids]))

// Widgets from the custom folder. `place` puts one on everyone's dashboard at once; without it, it waits in Settings.
export const widgetsOf = mine => (Array.isArray(mine?.widgets) ? mine.widgets : []).filter((w, i, all) => typeof w?.id === 'string' && /^[a-z0-9-]{1,30}$/.test(w.id) && words(w.name, 40) && typeof w.draw === 'function' && all.findIndex(x => x?.id === w.id) === i)
  .map(w => ({ id: `own-${w.id}`, name: words(w.name, 40), icon: SIGNS.includes(w.icon) ? w.icon : 'puzzle', tall: SIZES[Object.hasOwn(SIZES, w.size) ? w.size : 'medium'], about: words(w.about, 120) || 'From the custom folder.', ...PLACES.includes(w.place) ? { at: w.place } : { to: 'left' }, own: 'code', draw: w.draw }))
// A dashboard card from before there were widgets. It was always on the page, so it still is, on the left until someone moves it.
export const cardEntry = (draw, i, name) => ({ id: `own-card-${i + 1}`, name: words(name, 40) || `Your card ${i + 1}`, icon: 'puzzle', tall: SIZES.medium, about: 'A card from the custom folder.', at: 'left', own: 'code', draw })

// ---- What the parts say ----
// {sensor.porch} in a text becomes what the device reports.
export const filled = (text, say) => text.replace(/\{([a-z_]+\.[a-z0-9_]+)\}/g, (_, id) => say(id))
export const share = (value, min, max) => { const n = Number(value); return value === '' || value == null || !Number.isFinite(n) ? null : Math.min(1, Math.max(0, (n - min) / (max - min))) }
export function daysUntil(date, now = new Date()) { const n = Math.round((Date.parse(`${date}T00:00Z`) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago` }

// ---- The text for Claude ----
const USEFUL = ['light', 'switch', 'sensor', 'binary_sensor', 'climate', 'fan', 'cover', 'lock', 'media_player', 'camera', 'scene', 'script', 'button', 'input_button', 'input_boolean', 'input_number', 'input_select', 'number', 'select', 'vacuum', 'humidifier', 'water_heater', 'valve', 'weather']
// The devices by room, without those that only serve to set something up. Where people are stays out.
export function thingsFor(states, reg, most = 600) {
  const entity = new Map(reg.entities.map(e => [e.entity_id, e])), device = new Map(reg.devices.map(d => [d.id, d])), area = new Map(reg.areas.map(a => [a.area_id, a.name]))
  const rows = Object.keys(states).filter(id => USEFUL.includes(domain(id)) && !entity.get(id)?.hidden_by && !entity.get(id)?.entity_category)
    .map(id => { const e = entity.get(id), a = states[id].attributes || {}; return { id, name: a.friendly_name || id, unit: a.unit_of_measurement || '', room: area.get(e?.area_id || device.get(e?.device_id)?.area_id) || '' } })
  return rows.sort((a, b) => !a.room - !b.room || a.room.localeCompare(b.room) || a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, most)
}
export const SAMPLE = { lanternbeam: 'widget', name: 'Porch', about: 'How warm it is on the porch, and its light.', icon: 'thermometer', parts: [{ show: 'big', id: 'sensor.porch_temperature', name: 'On the porch' }, { show: 'chart', id: 'sensor.porch_temperature', hours: 24 }, { show: 'control', id: 'light.porch' }, { show: 'text', text: 'The door is {binary_sensor.porch_door}.' }] }
export function promptForWidget(wish, things, now = null) {
  const rooms = Map.groupBy ? Map.groupBy(things, t => t.room) : things.reduce((all, t) => all.set(t.room, [...all.get(t.room) || [], t]), new Map())
  const { id: _, ...had } = now || {}
  return `${now ? 'Please change my widget for Lanternbeam, a page for Home Assistant.' : 'I want a widget for the dashboard of Lanternbeam, a page for Home Assistant.'}

What I want: ${wish.trim() || (now ? 'ask me what to change.' : 'ask me what it should show.')}
${now ? `\nThe widget as it is now:\n${JSON.stringify(had)}\n` : ''}
Answer with one code block that holds only JSON, so I can copy it and paste it in Settings. If something is unclear, or a device I mention isn't in my list, ask me first. Use only ids from my list, exactly as they are written.

The JSON: { "lanternbeam": "widget", "name", "about", "icon", "parts" }
name: up to 40 characters. about: one sentence, up to 120 characters.
icon: one of ${SIGNS.join(', ')}.
parts: 1 to ${MOST_PARTS}, shown from top to bottom. The dashboard doesn't scroll, so use as few as you can. There is often room for about 250 pixels: a line takes 45, big 65, a chart 90, a camera 130, and the control of a light 105. Each has "show" and may have a "name" of up to 40 characters:
{ "show": "value", "id" } a line with what a device reports
{ "show": "big", "id" } the same in large letters
{ "show": "control", "id" } a line with the device's switch, slider or buttons
{ "show": "bar", "id", "min", "max" } a bar between two numbers
{ "show": "chart", "id", "hours" } a line of a sensor with numbers over the last 1 to 48 hours
{ "show": "camera", "id" } live video
{ "show": "button", "id" } runs a scene, a script or a button
{ "show": "text", "text" } a sentence. {sensor.some_id} in it becomes what that device reports
{ "show": "days", "date": "2027-07-04" } how many days until then
Nothing else is possible: no code, no HTML, no addresses and no other fields.

An example:
${JSON.stringify(SAMPLE)}

My devices, by room:
${[...rooms].map(([room, list]) => `${room || 'Without a room'}\n${list.map(t => `- ${t.name}: ${t.id}${t.unit ? ` (${t.unit})` : ''}`).join('\n')}`).join('\n')}`
}

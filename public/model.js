// Turns Home Assistant's data into what the pages show. No network or page access, so it can be tested alone.

export function normalizeAddress(text) {
  const host = String(text).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '')
  return /^[a-z0-9-]+\.ui\.nabu\.casa$/.test(host) ? `https://${host}` : null
}

export const domainOf = id => id.slice(0, id.indexOf('.'))
const has = (state, bit) => (state.attributes.supported_features & bit) !== 0
export const isDown = state => !state || state.state === 'unavailable'

const CONTROLS = ['light', 'switch', 'input_boolean', 'fan', 'humidifier', 'siren', 'cover', 'valve', 'lock', 'climate', 'media_player', 'vacuum', 'lawn_mower', 'select', 'input_select', 'number', 'input_number', 'scene', 'script', 'button', 'input_button']
const READINGS = ['sensor', 'binary_sensor', 'alarm_control_panel', 'water_heater', 'weather', 'person']
const MAIN_READINGS = ['temperature', 'humidity', 'door', 'window', 'garage_door', 'opening', 'motion', 'occupancy', 'presence', 'moisture', 'smoke', 'gas', 'carbon_monoxide', 'carbon_dioxide', 'power', 'problem', 'safety', 'tamper']

export const nameOf = state => state.attributes.friendly_name || state.entity_id

const WORDS = {
  door: ['Closed', 'Open'], window: ['Closed', 'Open'], garage_door: ['Closed', 'Open'], opening: ['Closed', 'Open'],
  motion: ['Clear', 'Detected'], occupancy: ['Clear', 'Detected'], presence: ['Away', 'Home'], moving: ['Still', 'Moving'], vibration: ['Clear', 'Detected'], sound: ['Clear', 'Detected'],
  smoke: ['Clear', 'Detected'], gas: ['Clear', 'Detected'], carbon_monoxide: ['Clear', 'Detected'], moisture: ['Dry', 'Wet'],
  problem: ['OK', 'Problem'], safety: ['Safe', 'Unsafe'], tamper: ['Clear', 'Tampering detected'],
  battery: ['Normal', 'Low'], battery_charging: ['Not charging', 'Charging'], connectivity: ['Disconnected', 'Connected'],
  plug: ['Unplugged', 'Plugged in'], power: ['No power', 'Powered'], running: ['Not running', 'Running'], lock: ['Locked', 'Unlocked'],
  cold: ['Normal', 'Cold'], heat: ['Normal', 'Hot'], light: ['No light', 'Light detected'], update: ['Up to date', 'Update available'],
}
const sentence = s => { const t = String(s).replaceAll('_', ' '); return t.charAt(0).toUpperCase() + t.slice(1) }

export function describe(state) {
  if (isDown(state)) return 'Not responding'
  const { state: value, attributes: a } = state, domain = domainOf(state.entity_id)
  if (value === 'unknown') return 'Unknown'
  if (domain === 'binary_sensor') return (WORDS[a.device_class] || ['Off', 'On'])[value === 'on' ? 1 : 0]
  if (['sensor', 'number', 'input_number'].includes(domain)) {
    if (a.device_class === 'timestamp') return clock(new Date(value))
    const n = Number(value)
    if (value.trim() !== '' && Number.isFinite(n) && (a.unit_of_measurement || a.state_class || domain !== 'sensor')) {
      const text = n.toLocaleString(undefined, { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2 }), unit = a.unit_of_measurement
      return !unit ? text : unit === '%' || unit.startsWith('°') ? text + unit : `${text} ${unit}`
    }
    return a.device_class === 'enum' ? sentence(value) : value
  }
  return sentence(value)
}

export function clock(date, now = new Date()) {
  if (Number.isNaN(date.getTime())) return 'Unknown'
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return date.toDateString() === now.toDateString() ? time : `${date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${time}`
}

// What a row lets you do. "confirm" is asked before anything is sent.
export function controlsFor(state) {
  const domain = domainOf(state.entity_id), a = state.attributes, value = state.state, name = nameOf(state), out = []
  const button = (label, service, extra = {}) => out.push({ kind: 'button', label, domain, service, ...extra })
  const slide = (label, service, field, current, min, max, step, unit) => out.push({ kind: 'range', label, domain, service, field, value: current, min, max, step, unit })
  const toggle = () => out.push({ kind: 'toggle', on: value === 'on', domain, onService: 'turn_on', offService: 'turn_off' })
  const choose = (label, options, current, service, field) => options?.length && out.push({ kind: 'choice', label, options, value: current, domain, service, field })
  switch (domain) {
    case 'light':
      toggle()
      if (value === 'on' && !state.waiting && a.supported_color_modes?.some(m => m !== 'onoff')) slide('Brightness', 'turn_on', 'brightness_pct', Math.round((a.brightness ?? 0) / 2.55), 1, 100, 1, '%')
      break
    case 'fan':
      toggle()
      if (value === 'on' && !state.waiting && has(state, 1)) slide('Speed', 'set_percentage', 'percentage', Math.round(a.percentage ?? 0), 0, 100, a.percentage_step || 1, '%')
      break
    case 'switch': case 'input_boolean': case 'humidifier': case 'siren':
      toggle()
      break
    case 'cover': case 'valve': {
      const guarded = domain === 'valve' || ['garage', 'door', 'gate'].includes(a.device_class)
      const services = domain === 'cover' ? ['open_cover', 'close_cover', 'stop_cover'] : ['open_valve', 'close_valve', 'stop_valve']
      if (has(state, 1)) button('Open', services[0], { off: value === 'open' && (a.current_position ?? a.current_valve_position ?? 100) === 100, confirm: guarded && `Open ${name}?` })
      if (has(state, 2)) button('Close', services[1], { off: value === 'closed' })
      if (has(state, 8) && /ing$/.test(value)) button('Stop', services[2])
      if (domain === 'cover' && !guarded && has(state, 4)) slide('Position', 'set_cover_position', 'position', a.current_position ?? 0, 0, 100, 1, '%')
      break
    }
    case 'lock':
      if (value === 'locked') button('Unlock', 'unlock', { confirm: `Unlock ${name}?` })
      else button('Lock', 'lock', { off: value === 'locking' })
      break
    case 'climate':
      if (has(state, 1) && a.temperature != null) out.push({ kind: 'step', label: 'Set to', domain, service: 'set_temperature', field: 'temperature', value: a.temperature, min: a.min_temp, max: a.max_temp, step: a.target_temp_step || 1, unit: '°' })
      choose('Mode', a.hvac_modes, value, 'set_hvac_mode', 'hvac_mode')
      break
    case 'media_player':
      if (['playing', 'paused', 'buffering'].includes(value)) {
        if (value === 'paused' ? has(state, 16384) : has(state, 1)) button(value === 'paused' ? 'Play' : 'Pause', value === 'paused' ? 'media_play' : 'media_pause')
        if (has(state, 32)) button('Next', 'media_next_track')
      }
      if (value === 'off' ? has(state, 128) : has(state, 256)) button(value === 'off' ? 'Turn on' : 'Turn off', value === 'off' ? 'turn_on' : 'turn_off')
      if (has(state, 4) && a.volume_level != null) out.push({ kind: 'range', label: 'Volume', domain, service: 'volume_set', field: 'volume_level', scale: 0.01, value: Math.round(a.volume_level * 100), min: 0, max: 100, step: 1, unit: '%' })
      break
    case 'vacuum':
      if (['cleaning', 'returning'].includes(value)) { if (has(state, 4)) button('Pause', 'pause') } else if (has(state, 8192)) button('Start', 'start')
      if (has(state, 16) && !['docked', 'returning'].includes(value)) button('Send to dock', 'return_to_base')
      break
    case 'lawn_mower':
      if (value === 'mowing') { if (has(state, 2)) button('Pause', 'pause') } else if (has(state, 1)) button('Start', 'start_mowing', { confirm: `Start ${name}?` })
      if (has(state, 4) && value !== 'docked') button('Send to dock', 'dock')
      break
    case 'select': case 'input_select':
      choose(name, a.options, value, 'select_option', 'option')
      break
    case 'number': case 'input_number':
      out.push({ kind: 'step', label: '', domain, service: 'set_value', field: 'value', value: Number(value), min: a.min, max: a.max, step: a.step || 1, unit: a.unit_of_measurement || '' })
      break
    case 'scene': button('Activate', 'turn_on'); break
    case 'script': button(value === 'on' ? 'Stop' : 'Run', value === 'on' ? 'turn_off' : 'turn_on'); break
    case 'button': case 'input_button': button('Press', 'press'); break
  }
  return out
}

// A few colors for a light that is on. Whites use the light's own white, so they look right and stay bright.
const WHITES = [['Warm white', 2700, '#ffc98a'], ['Neutral white', 4000, '#ffe6cf'], ['Cool white', 6500, '#eaf1ff']]
const COLORS = [['Red', [255, 0, 0]], ['Orange', [255, 120, 0]], ['Green', [0, 255, 0]], ['Blue', [0, 60, 255]], ['Purple', [150, 0, 255]], ['Pink', [255, 40, 150]]]
const hueOf = ([r, g, b]) => { const top = Math.max(r, g, b), d = top - Math.min(r, g, b); return d ? ((top === r ? (g - b) / d : top === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360 : 0 }
export function colorsFor(state) {
  const a = state.attributes, modes = a.supported_color_modes || [], white = modes.includes('color_temp'), color = modes.some(m => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m))
  if (state.state !== 'on' || !white && !color) return []
  const clamp = k => Math.min(a.max_color_temp_kelvin || k, Math.max(a.min_color_temp_kelvin || k, k))
  const options = [...WHITES.filter(w => !color || w[0] !== 'Neutral white').map(([name, k, css]) => ({ name, css, data: white ? { color_temp_kelvin: clamp(k) } : { rgb_color: rgb(css.slice(1)) }, kelvin: clamp(k) })),
    ...color ? COLORS.map(([name, c]) => ({ name, css: `rgb(${c})`, data: { rgb_color: c }, hue: hueOf(c) })) : []]
  // Lights can't show every color exactly, so the nearest choice counts as the current one.
  let now = -1, far = Infinity
  const [hue, full] = a.hs_color || []
  options.forEach((o, i) => {
    const off = o.hue === undefined ? a.color_mode === 'color_temp' ? Math.abs(a.color_temp_kelvin - o.kelvin) / 25 : Infinity : a.color_mode !== 'color_temp' && full > 50 ? Math.min(Math.abs(hue - o.hue), 360 - Math.abs(hue - o.hue)) : Infinity
    if (off <= 14 && off < far) { far = off; now = i }
  })
  return [{ kind: 'colors', label: 'Color', domain: 'light', service: 'turn_on', options: options.map(({ name, css, data }) => ({ name, css, data })), value: now }]
}
export const withColors = state => [...controlsFor(state), ...domainOf(state.entity_id) === 'light' ? colorsFor(state) : []]

// Text beside the name. Empty when the control already says it.
export function detail(state) {
  if (isDown(state)) return 'Not responding'
  const domain = domainOf(state.entity_id), a = state.attributes
  if (domain === 'climate') {
    const mode = a.hvac_action ? sentence(a.hvac_action) : ''
    return [a.current_temperature != null ? `Now ${a.current_temperature}°` : '', a.target_temp_low != null ? `Set ${a.target_temp_low}° to ${a.target_temp_high}°` : '', mode].filter(Boolean).join(', ')
  }
  if (domain === 'media_player') return [sentence(state.state), a.media_title && (a.media_artist ? `${a.media_title} by ${a.media_artist}` : a.media_title)].filter(Boolean).join(': ')
  if (['cover', 'valve', 'lock', 'vacuum', 'lawn_mower'].includes(domain)) return sentence(state.state)
  return ''
}

export const isBambu = device => /bambu/i.test(device?.manufacturer || '')

// Printers, solar panels and Sleep Number beds have pages of their own, unless they are turned off in the Settings tab.
const hasOwnPage = (entry, device, off) => isBambu(device) && !off.includes('bambu') || /enphase/i.test(device?.manufacturer || '') && !off.includes('solar') || entry?.platform === 'sleepiq' && !off.includes('sleep')

function index(reg) {
  return { entities: new Map(reg.entities.map(e => [e.entity_id, e])), devices: new Map(reg.devices.map(d => [d.id, d])) }
}

export function buildRooms(states, reg, elsewhere = new Set(), off = []) {
  const { entities, devices } = index(reg), lamps = lightSwitches(states, reg), rooms = new Map(reg.areas.map(a => [a.area_id, { id: a.area_id, name: a.name, lamps, controls: [], scenes: [], readings: [], more: [], cameras: [] }]))
  const none = { id: '', name: 'Not in a room', lamps, controls: [], scenes: [], readings: [], more: [], cameras: [] }
  for (const [id, state] of Object.entries(states)) {
    const entry = entities.get(id), device = devices.get(entry?.device_id), domain = domainOf(id)
    if (entry && (entry.hidden_by || entry.entity_category) || hasOwnPage(entry, device, off) || elsewhere.has(entry?.device_id)) continue
    const room = rooms.get(entry?.area_id || device?.area_id) || none
    if (domain === 'camera') room.cameras.push(id)
    else if (domain === 'scene') room.scenes.push(id)
    else if (CONTROLS.includes(domain)) room.controls.push(id)
    else if (READINGS.includes(domain)) (domain !== 'sensor' && domain !== 'binary_sensor' || MAIN_READINGS.includes(state.attributes.device_class) ? room.readings : room.more).push(id)
  }
  const byName = (a, b) => CONTROLS.indexOf(domainOf(a)) - CONTROLS.indexOf(domainOf(b)) || nameOf(states[a]).localeCompare(nameOf(states[b]))
  const list = [...rooms.values(), none].filter(r => r.controls.length + r.scenes.length + r.readings.length + r.more.length + r.cameras.length)
  for (const r of list) for (const k of ['controls', 'scenes', 'readings', 'more', 'cameras']) r[k].sort(byName)
  return list
}

// A wall switch that works a lamp is a switch to Home Assistant, which can't know what hangs on it. Its name or its icon says so. A plug with a meter feeds equipment, and a printer's plug must not go off with the lights, so those stay switches.
const LIT = /\b(lights?|lamps?|chandeliers?|sconces?)\b/i, NOT_LIT = /\b(sensors?|motion|modes?|alarms?|automations?|schedules?|sync|effects?|status|indicators?|power|printers?)\b/i, LIT_ICON = /^mdi:.*(light|lamp|chandelier|sconce)/, NOT_LIT_ICON = /lightning|highlight|flashlight|lighthouse|light-switch|traffic|alarm|-off-outline$/
const METERS = ['power', 'energy']
// Insteon's in-wall switches without a dimmer. Most work a lamp, so they count by what they are, and a name such as Cabinet is enough. A name that says they work something else, or an icon of your own, keeps one out.
const WALL = /^24(66|74|76|77)S/, NOT_LAMP = /\b(fans?|disposals?|heat(er|ers|ing)?|pumps?|outlets?|plugs?|chargers?|fridge|refrigerators?|freezers?|fireplaces?|sprinklers?|openers?|tvs?|gates?|doors?)\b/i
export function lightSwitches(states, reg) {
  const { entities, devices } = index(reg), metered = new Set(reg.entities.filter(e => e.device_id && METERS.includes(states[e.entity_id]?.attributes.device_class)).map(e => e.device_id)), out = new Set()
  for (const [id, state] of Object.entries(states)) {
    if (domainOf(id) !== 'switch') continue
    const entry = entities.get(id), name = nameOf(state), icon = state.attributes.icon || entry?.icon || '', wall = entry?.platform === 'insteon' && WALL.test(devices.get(entry.device_id)?.model || '')
    if (entry && (entry.hidden_by || entry.entity_category || entry.platform === 'unifi') || state.attributes.device_class === 'outlet' || metered.has(entry?.device_id) || isBambu(devices.get(entry?.device_id))) continue
    if (LIT_ICON.test(icon) && !NOT_LIT_ICON.test(icon) || LIT.test(name) && !NOT_LIT.test(name) || wall && !icon && !NOT_LAMP.test(name) && !NOT_LIT.test(name)) out.add(id)
  }
  return out
}
// A light's own service does nothing to a switch, so a list that has one goes through the service for everything.
export const lightDomain = ids => [ids].flat().every(id => domainOf(id) === 'light') ? 'light' : 'homeassistant'

// A light that stands for others, such as a Hue room or zone. Counting it would count its lights twice, and "Lights off" on it could reach other rooms.
export const isGroup = (state, states) => Array.isArray(state?.attributes.entity_id) && state.attributes.entity_id.some(id => states[id])
// `lamps` are the switches of the home that work a light.
export const isLight = (room, id) => domainOf(id) === 'light' || !!room.lamps?.has(id)
export const litLights = (room, states) => room.controls.filter(id => isLight(room, id) && states[id]?.state === 'on' && !isGroup(states[id], states))

export function roomSummary(room, states) {
  const count = test => room.controls.filter(id => states[id] && test(states[id], domainOf(id))).length, out = []
  const lights = litLights(room, states).length, unlocked = count((s, d) => d === 'lock' && s.state !== 'locked' && !isDown(s)), down = count(s => isDown(s))
  const open = count((s, d) => d === 'cover' && ['garage', 'door', 'gate'].includes(s.attributes.device_class) && s.state !== 'closed' && !isDown(s))
  if (lights) out.push(`${lights} light${lights === 1 ? '' : 's'} on`)
  if (unlocked) out.push(`${unlocked} unlocked`)
  if (open) out.push(`${open} door${open === 1 ? '' : 's'} open`)
  if (down) out.push(`${down} not responding`)
  return out.join(', ')
}

// The printer integration has renamed entities over time, so each value lists every name it is known by.
const PARTS = {
  progress: ['print_progress'], remaining: ['remaining_time'], end: ['end_time'], layer: ['current_layer'], layers: ['total_layer_count', 'total_layers'],
  status: ['print_status'], stage: ['current_stage'], task: ['task_name', 'subtask_name'], picture: ['cover_image'],
  bed: ['bed_temperature', 'bed'], bedTarget: ['target_bed_temperature', 'bed_target_temperature', 'target_bed'],
  nozzle: ['nozzle_temperature', 'active_nozzle_temperature', 'nozzle'], nozzleTarget: ['target_nozzle_temperature', 'nozzle_target_temperature', 'target_nozzle'],
  left: ['left_nozzle_temperature', 'left_nozzle'], right: ['right_nozzle_temperature', 'right_nozzle'],
  chamber: ['chamber_temperature', 'chamber'],
  pause: ['pause', 'pause_printing'], resume: ['resume', 'resume_printing'], stop: ['stop', 'stop_printing'], speed: ['printing_speed'],
  door: ['door_open', 'door'], tip: ['nozzle_size', 'nozzle_diameter'], tipKind: ['nozzle_type'], plate: ['print_bed_type'], used: ['total_usage'],
  bedLight: ['heatbed_light'],
  partFan: ['part_fan_speed', 'cooling_fan_speed'], exhaustFan: ['exhaust_fan_speed'], chamberFan: ['chamber_fan_speed'],
}
const DOMAIN = { pause: 'button', resume: 'button', stop: 'button', speed: 'select', picture: 'image', door: 'binary_sensor', bedLight: 'light' }
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

export function buildPrinters(states, reg) {
  const { devices } = index(reg), live = reg.entities.filter(e => !e.disabled_by && states[e.entity_id])
  const root = d => { let at = d; for (let i = 0; i < 5; i++) { const up = devices.get(at.via_device_id); if (!isBambu(up)) break; at = up } return at }
  const groups = new Map()
  for (const d of reg.devices) if (isBambu(d)) { const r = root(d); groups.set(r.id, [...(groups.get(r.id) || []), d]) }
  const printers = []
  for (const [id, members] of groups) {
    const main = devices.get(id), own = live.filter(e => e.device_id === id), kids = live.filter(e => e.device_id !== id && members.some(d => d.id === e.device_id))
    const find = key => {
      const domain = DOMAIN[key] || 'sensor', pool = own.filter(e => domainOf(e.entity_id) === domain)
      for (const n of PARTS[key]) {
        const hit = pool.find(e => e.translation_key === n || slug(e.original_name) === n) || pool.find(e => e.entity_id.endsWith('_' + n) && !e.entity_id.endsWith('_target_' + n) && !/_(left|right|active)_/.test(e.entity_id.slice(0, -n.length)))
        if (hit) return hit.entity_id
      }
    }
    const parts = Object.fromEntries(Object.keys(PARTS).map(k => [k, find(k)]))
    if (!parts.status && !parts.progress) continue
    const used = new Set(Object.entries(parts).filter(([k]) => k !== 'bedLight').map(([, id]) => id)), trays = kids.concat(own).filter(e => domainOf(e.entity_id) === 'sensor' && /(^|_)(tray_\d+|external_spool\w*)$/.test(slug(e.original_name) || e.entity_id)).map(e => e.entity_id).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    trays.forEach(t => used.add(t))
    // One group per filament unit, so tray 1 of one unit can't be mistaken for tray 1 of another.
    const unitOf = new Map(live.map(e => [e.entity_id, e.device_id])), units = []
    for (const t of trays) {
      const owner = devices.get(unitOf.get(t)), found = units.find(u => u.id === owner.id)
      if (found) found.trays.push(t)
      else units.push({ id: owner.id, name: owner.id === id || /external/i.test(owner.model || '') ? 'External spool' : owner.name_by_user || owner.model || owner.name, trays: [t] })
    }
    units.sort((a, b) => (a.name === 'External spool') - (b.name === 'External spool') || a.name.localeCompare(b.name))
    const visible = [...own, ...kids].filter(e => !e.hidden_by && !e.entity_category && !used.has(e.entity_id))
    printers.push({
      id, name: main.name_by_user || main.name || 'Printer', model: main.model || '', parts, trays: units.flatMap(u => u.trays), units,
      camera: own.find(e => domainOf(e.entity_id) === 'camera')?.entity_id,
      // Every light inside the machine, also one that is hidden from the lists, because the picture glows with it.
      glows: own.filter(e => domainOf(e.entity_id) === 'light').map(e => e.entity_id),
      lights: visible.filter(e => ['light', 'fan'].includes(domainOf(e.entity_id))).map(e => e.entity_id),
      more: visible.filter(e => ['sensor', 'binary_sensor'].includes(domainOf(e.entity_id))).map(e => e.entity_id),
    })
  }
  return printers.sort((a, b) => a.name.localeCompare(b.name))
}

const number = state => { const n = isDown(state) || state.state === 'unknown' || state.state === '' ? NaN : Number(state.state); return Number.isFinite(n) ? n : null }
const PRINT = { running: 'Printing', pause: 'Paused', paused: 'Paused', finish: 'Finished', failed: 'Print failed', idle: 'Idle', prepare: 'Preparing', slicing: 'Slicing', init: 'Starting up', offline: 'Printer is off or out of reach' }

export function minutesLeft(state) {
  const n = number(state)
  if (n === null) return null
  const unit = state.attributes.unit_of_measurement
  return Math.round(unit === 'h' ? n * 60 : unit === 's' ? n / 60 : unit === 'd' ? n * 1440 : n)
}
export const duration = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`

export function printerView(printer, states, now = new Date()) {
  const p = printer.parts, at = k => states[p[k]], raw = isDown(at('status')) ? 'offline' : at('status').state
  const active = ['running', 'pause', 'paused', 'prepare'].includes(raw), left = active ? minutesLeft(at('remaining')) : null
  const heat = (label, k, t) => { const n = number(at(k)), goal = t ? number(at(t)) : null; return n === null ? null : { label, now: Math.round(n), goal: goal ? Math.round(goal) : null } }
  const nozzles = p.left && p.right ? [heat('Left nozzle', 'left'), heat('Right nozzle', 'right')] : [heat('Nozzle', 'nozzle', 'nozzleTarget')]
  return {
    raw, active, status: PRINT[raw] || sentence(raw), online: raw !== 'offline',
    progress: raw === 'offline' ? null : number(at('progress')), left, done: left ? new Date(now.getTime() + left * 60000) : null,
    layer: number(at('layer')), layers: number(at('layers')),
    task: isDown(at('task')) || ['unknown', ''].includes(at('task').state) ? '' : at('task').state,
    stage: active && at('stage') && !['unknown', 'unavailable', 'printing', 'idle'].includes(at('stage').state) ? sentence(at('stage').state) : '',
    heats: [...nozzles, heat('Bed', 'bed', 'bedTarget'), heat('Chamber', 'chamber')].filter(Boolean),
    canPause: raw === 'running' && !isDown(at('pause')), canResume: ['pause', 'paused'].includes(raw) && !isDown(at('resume')), canStop: active && !isDown(at('stop')),
    noControls: !p.pause && !p.stop,
    trays: printer.trays.map(id => {
      const s = states[id], a = s?.attributes || {}, color = /^#[0-9a-f]{6}/i.test(a.color || '') ? a.color.slice(0, 7) : null, remain = Number(a.remain ?? a.remaining_filament)
      return { id, unit: printer.units.find(u => u.trays.includes(id)).name, name: isDown(s) ? 'Not responding' : a.empty ? 'Empty' : s.state === '?' ? 'Not set' : a.name && a.name !== 'Empty' ? a.name : describe(s), color: a.empty ? null : color, code: color, colorName: a.empty || isDown(s) ? '' : String(a.color_name || '').trim(), left: !a.empty && remain > 0 ? remain : null, active: a.active === true }
    }),
  }
}

// The drawn pictures in /printers. A model without one shows none, not another model's.
const PICTURES = { x1carbon: 'x1c', ...Object.fromEntries(['a1mini', 'a1', 'a2l', 'p1p', 'p1s', 'p2s', 'p3c', 'x1', 'x1c', 'x1e', 'x2d', 'h2s', 'h2d', 'h2dpro', 'h2c', 'h3c'].map(k => [k, k])) }
export const printerPicture = model => { const k = String(model || '').toLowerCase().replace(/bambu ?lab|[^a-z0-9]/g, ''); return Object.hasOwn(PICTURES, k) ? PICTURES[k] : null }
// Home Assistant can keep the last light it saw, so a printer that is out of reach is never shown lit.
// The machine's own lights have their switches by its picture, the chamber light first. Everything else that can be switched is further down.
export function printerSwitches(printer) {
  const near = printer.lights.filter(id => printer.glows.includes(id)).sort((a, b) => (a === printer.parts.bedLight) - (b === printer.parts.bedLight))
  return { near, rest: printer.lights.filter(id => !near.includes(id)) }
}

// What the picture shows: the chamber light, the heatbed light ('blue', or 'red' while the bed still has to get warmer), and whether the print head moves. That is only during the printing itself, not while the printer heats up, changes filament, is paused or is done.
export function printerScene(printer, states) {
  const p = printer.parts, v = printerView(printer, states), on = id => states[id]?.state === 'on', warm = number(states[p.bed]), goal = number(states[p.bedTarget])
  if (!v.online) return { chamber: false, bed: null, moving: false }
  const heating = warm !== null && goal !== null ? goal > 0 && warm < goal - 2 : states[p.stage]?.state === 'heatbed_preheating'
  return { chamber: printer.glows.some(id => id !== p.bedLight && on(id)), bed: on(p.bedLight) ? heating ? 'red' : 'blue' : null, moving: v.raw === 'running' && !v.stage }
}

// The few things worth knowing next to the picture. What can change is left out while the printer is out of reach.
export function printerFacts(printer, states) {
  const p = printer.parts, v = printerView(printer, states), at = k => { const s = states[p[k]]; return isDown(s) || ['unknown', ''].includes(s.state) ? null : s.state }, out = []
  const say = (label, value) => { if (value) out.push({ label, value }) }
  if (v.online) {
    // A light with its own switch beside the picture needs no line here.
    const now = printerScene(printer, states), known = id => states[id] && !printer.lights.includes(id) && !isDown(states[id]) && states[id].state !== 'unknown'
    if (printer.glows.some(id => id !== p.bedLight && known(id))) say('Chamber light', now.chamber ? 'On' : 'Off')
    if (known(p.bedLight)) say('Heatbed light', { blue: 'On', red: 'On, bed is heating' }[now.bed] || 'Off')
    say('Door', { on: 'Open', off: 'Closed' }[at('door')])
    const fans = [['part', 'partFan'], ['exhaust', 'exhaustFan'], ['chamber', 'chamberFan']].map(([name, k]) => [name, number(states[p[k]])]).filter(([, n]) => n !== null), going = fans.filter(([, n]) => n > 0)
    if (fans.length) say('Fans', going.length ? sentence(going.map(([name, n]) => `${name} ${Math.round(n)}%`).join(', ')) : 'Off')
    say('Plate', at('plate') && sentence(at('plate')))
  }
  const size = number(states[p.tip]), used = number(states[p.used])
  say('Nozzle size', size && [`${size} mm`, at('tipKind')?.replaceAll('_', ' ')].filter(Boolean).join(' '))
  say('Total use', used && `${Math.round(used).toLocaleString()} ${Math.round(used) === 1 ? 'hour' : 'hours'}`)
  return out
}

// A plain word for a spool whose maker's color name is not known.
const PLAIN = { Black: '000000', White: 'ffffff', Gray: '808080', 'Light gray': 'c8c8c8', Red: 'd02020', Orange: 'ff7a1a', Yellow: 'f7d930', Green: '20a040', 'Light green': 'a0e080', Teal: '109090', 'Light blue': '80c8f0', Blue: '2050d0', 'Dark blue': '102060', Purple: '7030a0', Pink: 'f090b0', Brown: '6b4028', 'Light brown': '8a6c58', Beige: 'e0d0b0' }
const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
export function plainColor(hex) {
  const at = rgb(hex.replace('#', '')), far = to => rgb(to).reduce((sum, v, i) => sum + [2, 4, 3][i] * (v - at[i]) ** 2, 0)
  return Object.keys(PLAIN).reduce((a, b) => far(PLAIN[b]) < far(PLAIN[a]) ? b : a)
}

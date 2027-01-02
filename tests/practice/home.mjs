// A made-up home that answers like Home Assistant's WebSocket. Nothing in it is a real home.
export const now = Date.now()
const S = {}, E = [], D = [], areas = [], T = new Date(now - 3600000).toISOString()
const area = (id, name, floor) => areas.push({ area_id: id, name, floor_id: floor })
area('living', 'Living Room', 'f1'); area('kitchen', 'Kitchen', 'f1'); area('entry', 'Entry', 'f1'); area('garage', 'Garage', 'f1'); area('office', 'Office', 'f2'); area('bedroom', 'Bedroom', 'f2'); area('workshop', 'Workshop', 'f2'); area('yard', 'Front Yard', null)
const device = (id, name, area_id, more = {}) => D.push({ id, name, name_by_user: null, area_id, manufacturer: 'Practice', model: '', via_device_id: null, ...more })
const add = (id, state, attributes = {}, device_id = null, area_id = null, more = {}) => { S[id] = { entity_id: id, state: String(state), attributes, last_changed: T, last_updated: T, context: { id: 'c', parent_id: null, user_id: null } }; E.push({ entity_id: id, device_id, area_id, hidden_by: null, disabled_by: null, entity_category: null, platform: 'practice', original_name: null, translation_key: null, ...more }) }
for (const [room, name, on] of [['living', 'Living Room Lamp', 1], ['living', 'Living Room Ceiling', 1], ['kitchen', 'Kitchen Island', 1], ['entry', 'Entry Light', 0], ['garage', 'Garage Strip', 0], ['office', 'Office Desk', 1], ['bedroom', 'Bedroom Left', 0], ['bedroom', 'Bedroom Right', 0], ['workshop', 'Workshop Bench', 1]]) add('light.' + name.toLowerCase().replaceAll(' ', '_'), on ? 'on' : 'off', { friendly_name: name, supported_color_modes: ['color_temp'], brightness: on ? 180 : null }, null, room)
// A wall switch that works a lamp: Home Assistant calls it a switch, and its room has no other light.
add('switch.yard_light', 'on', { friendly_name: 'Front Yard Light' }, null, 'yard')
add('lock.front_door', 'locked', { friendly_name: 'Front Door' }, null, 'entry')
for (const [id, name, room] of [['front', 'Front Door Sensor', 'entry'], ['back', 'Back Door', 'kitchen'], ['side', 'Garage Side Door', 'garage']]) add('binary_sensor.' + id, 'off', { friendly_name: name, device_class: 'door' }, null, room)
for (const [room, name, on] of [['kitchen', 'Kitchen', 0], ['garage', 'Garage', 0], ['yard', 'Front Yard', 1]]) add(`binary_sensor.${room}_motion`, on ? 'on' : 'off', { friendly_name: name + ' Motion', device_class: 'motion' }, null, room)
for (const [room, name, t] of [['living', 'Living Room', 71.2], ['kitchen', 'Kitchen', 70.4], ['office', 'Office', 72.8], ['workshop', 'Workshop', 74.1], ['yard', 'Front Yard', 63.5]]) add(`sensor.${room}_temperature`, t, { friendly_name: name + ' Temperature', device_class: 'temperature', unit_of_measurement: '°F' }, null, room)
add('weather.home', 'partlycloudy', { friendly_name: 'Home', temperature: 72, temperature_unit: '°F', humidity: 48, wind_speed: 7, wind_speed_unit: 'mph', supported_features: 1 }); add('sun.sun', 'above_horizon', { friendly_name: 'Sun', next_setting: '2027-01-02T23:10:00+00:00', next_rising: '2027-01-03T13:20:00+00:00' })
for (const c of ['Doorbell', 'Driveway', 'Kitchen Camera']) add('camera.' + c.toLowerCase().replaceAll(' ', '_'), 'streaming', { friendly_name: c, entity_picture: '/none' })
const printer = (id, name, model, status, pct, left) => {
  device(id, name, 'workshop', { manufacturer: 'Bambu Lab', model }); const p = (n, s, unit, dom = 'sensor') => add(`${dom}.${id}_${n}`, s, { friendly_name: `${name} ${n.replaceAll('_', ' ')}`, unit_of_measurement: unit }, id, null, { translation_key: n, original_name: n })
  p('print_status', status); p('print_progress', pct, '%'); p('remaining_time', left, 'h'); p('task_name', 'Practice part'); p('current_layer', 120); add(`button.${id}_pause`, 'unknown', { friendly_name: `${name} Pause` }, id, null, { translation_key: 'pause' }); add(`button.${id}_stop`, 'unknown', { friendly_name: `${name} Stop` }, id, null, { translation_key: 'stop' }); p('total_layer_count', 260); p('bed_temperature', 60, '°C'); p('nozzle_temperature', 219, '°C')
}
const ams = (id, printer, colors) => { device(id, 'AMS 1', 'workshop', { manufacturer: 'Bambu Lab', model: 'AMS 2 Pro', via_device_id: printer }); colors.forEach(([name, color, more = {}], i) => add(`sensor.${id}_tray_${i + 1}`, color ? name : 'Empty', { friendly_name: `AMS 1 Tray ${i + 1}`, name, color, empty: !color, active: i === 0, type: 'PLA', remain: 60, ...more }, id, null, { original_name: `Tray ${i + 1}`, translation_key: 'tray' })) }
ams('h2d_ams', 'h2d', [['Bambu PLA Basic', '#F7E6DEFF'], ['Bambu PETG HF', '#0A2989FF'], ['Generic PLA', '#C12E1FFF'], ['', '']])
printer('h2d', 'H2D', 'H2D', 'running', 78, 1.4); printer('a1', 'A1', 'A1', 'running', 45, 3.2); printer('p1p', 'P1P', 'P1P', 'idle', 0, 0)
for (const [id, name, w, room] of [['h2d_plug', 'H2D Power', 412, 'workshop'], ['a1_plug', 'A1 Power', 188, 'workshop'], ['fridge_plug', 'Refrigerator power', 96, 'kitchen']]) { device(id, name, room); add('switch.' + id, 'on', { friendly_name: name }, id); add(`sensor.${id}_kwh`, 12, { friendly_name: name + ' energy', device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh' }, id); add(`sensor.${id}_w`, w, { friendly_name: name + ' draw', device_class: 'power', unit_of_measurement: 'W' }, id) }
device('envoy', 'Envoy', null, { manufacturer: 'Enphase', model: 'Envoy' }); add('sensor.envoy_current_net_power_consumption', -2.7, { device_class: 'power', unit_of_measurement: 'kW', friendly_name: 'Net' }, 'envoy', null, { original_name: 'Current net power consumption' })
for (let i = 0; i < 4; i++) { device('inv' + i, 'Inverter ' + i, null, { manufacturer: 'Enphase', model: 'Inverter' }); add('sensor.inv' + i, 1450, { device_class: 'power', unit_of_measurement: 'W', friendly_name: 'Inverter ' + i }, 'inv' + i) }
add('switch.guest_wifi', 'on', { friendly_name: 'Guest Wi-Fi' }, null, 'office', { platform: 'unifi' })
add('automation.fridge', 'on', { friendly_name: 'Refrigerator power watch', last_triggered: T }); add('automation.evening', 'on', { friendly_name: 'Evening lights', last_triggered: null }); add('scene.movie', 'unknown', { friendly_name: 'Movie night' }, null, 'living')
for (const [id, name] of [['shopping', 'Shopping'], ['chores', 'Chores']]) add('todo.' + id, 2, { friendly_name: name, supported_features: 127 })
device('drive_cam', 'Driveway', 'yard'); E.find(e => e.entity_id === 'camera.driveway').device_id = 'drive_cam'; add('event.driveway_motion', new Date(now - 120000).toISOString(), { friendly_name: 'Driveway Motion', device_class: 'motion', event_type: 'person' }, 'drive_cam')
// Two made-up lists, and a forecast that is counted from today.
export const todos = { 'todo.shopping': [['1', 'Milk'], ['2', 'Oranges'], ['3', 'Dish soap', 'completed']], 'todo.chores': [['4', 'Water the plants']] }
const coming = [['partlycloudy', 74, 55, 10], ['rainy', 66, 52, 80], ['sunny', 71, 49, 0], ['cloudy', 69, 51, 20], ['windy', 64, 45, 5], ['sunny', 68, 44, 0]].map(([condition, temperature, templow, precipitation_probability], i) => ({ datetime: new Date(now + i * 86400000).toISOString(), condition, temperature, templow, precipitation_probability }))
// Three made-up calendars. Their events are counted from today.
for (const [id, name, platform] of [['family', 'Family', 'caldav'], ['work', 'Work', 'remote_calendar'], ['birthdays', 'Birthdays', 'local_calendar']]) add('calendar.' + id, 'off', { friendly_name: name }, null, null, { platform })
const on = (days, h = 0, min = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, min) }, dated = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const timed = (summary, days, h, min, long, more = {}) => ({ summary, start: on(days, h, min).toISOString(), end: on(days, h, min + long).toISOString(), all_day: false, ...more }), whole = (summary, days, n = 1) => ({ summary, start: dated(on(days)), end: dated(on(days + n)), all_day: true })
export const calendars = {
  'calendar.family': [whole('Recycling', 0), timed('School run', 0, 8, 0, 30), timed('Dentist', 0, 10, 30, 60, { location: '1 Practice Street', description: '<p>Bring the <b>insurance card</b></p>' }), timed('Piano lesson', 0, 17, 0, 45), timed('Dinner with the neighbors', 0, 18, 30, 120), timed('Late film', 0, 23, 0, 150), timed('Soccer practice', 2, 16, 0, 90), whole('Trip to the lake', 5, 4), timed('Parents evening', -3, 18, 0, 60), timed('Haircut', 9, 14, 0, 45), ...[-14, -7, 7, 14].map(d => whole('Recycling', d))],
  'calendar.work': [...[-9, -7, -2, 0, 1, 4, 7, 11].map(d => timed('Team meeting', d, 9, 0, 30)), timed('Planning', 0, 10, 0, 120), timed('Call with the supplier', 0, 11, 15, 15), timed('Review', 1, 13, 0, 60), timed('Workshop', 4, 9, 30, 300)],
  'calendar.birthdays': [whole('Robin’s birthday', 3)],
}
// A Sleep Number bed with two made-up sleepers.
const kept = {}; device('bed', 'Bed', 'bedroom', { manufacturer: 'SleepNumber', model: 'Practice' })
const morning = new Date(now); morning.setHours(0, 5, 0, 0); const at = (days, h) => new Date(+morning - days * 86400000 + h * 3600000).toISOString()
for (const [n, who] of ['Alex Practice', 'Sam Practice'].entries()) {
  const key = who.split(' ')[0].toLowerCase(), part = (name, state, base, dom = 'sensor', more = {}) => { const id = `${dom}.bed_${key}_${name.toLowerCase().replaceAll(' ', '_')}`; add(id, state, { friendly_name: `${who} ${name}`, ...more }, 'bed', null, { platform: 'sleepiq', original_name: `SleepNumber Bed ${who} ${name}` }); if (base) kept[id] = base }
  part('Is In Bed', n ? 'off' : 'on', 0, 'binary_sensor'); part('SleepNumber', 45 + n * 10, 45 + n * 10); part('Firmness', 45 + n * 10, 0, 'number', { min: 5, max: 100, step: 5 }); part('Sleep Score', 81 - n * 5, 78 - n * 4); part('Sleep Duration', 7.4, 7.2, 'sensor', { unit_of_measurement: 'h' }); part('Restful Sleep', 6.1, 5.9, 'sensor', { unit_of_measurement: 'h' }); part('Restless Sleep', 1.3, 1.3, 'sensor', { unit_of_measurement: 'h' }); part('Heart Rate Average', 58 + n * 6, 58 + n * 6); part('Respiratory Rate Average', 14, 14); part('Bedtime', at(1, 22.7)); part('Wake Time', at(0, 6.4))
}
for (const side of ['Left', 'Right']) for (const [name, v] of [['Head Position', 20], ['Foot Position', 10]]) add(`number.bed_${side}_${name.split(' ')[0]}`.toLowerCase(), v, { friendly_name: `${side} ${name}`, min: 0, max: 100, step: 1 }, 'bed', null, { platform: 'sleepiq', original_name: `SleepNumber Bed ${side} ${name}` })
export const states = S, registry = { area: areas, device: D, entity: E, floor: [{ floor_id: 'f1', name: '1st Floor', level: 0 }, { floor_id: 'f2', name: '2nd Floor', level: 1 }] }
export const people = [['u1', 'Alex Practice', ['system-admin'], true], ['u2', 'Sam Practice', ['system-users'], false], ['u3', 'Guest', ['system-read-only'], false]].map(([id, name, group_ids, is_owner]) => ({ id, name, username: name.split(' ')[0].toLowerCase(), group_ids, is_owner, is_active: true, local_only: false, system_generated: false, credentials: [{ type: 'homeassistant' }] }))
const hour = 3600000
// What the site keeps itself. The map is made up as well.
// A made-up home in 3D, in feet.
export const house = { bounds: [0, 0, 34, 26], corners: [[0, 0], [34, 0], [0, 26], [34, 26]], spots: { 'light.living_room_lamp': [3, 23, 4], 'lock.front_door': [18, 0, 3] },
  rooms: [{ area: 'living', name: 'Living Room', at: [9, 17], size: 16 }, { area: 'kitchen', name: 'Kitchen', at: [26, 19], size: 14 }, { area: 'kitchen', name: 'Breakfast Corner', at: [31, 11], size: 6 }, { area: 'entry', name: 'Entry', at: [18, 4], size: 9 }, { area: 'garage', name: 'Garage', at: [7, 4], size: 12 }],
  parts: [['floor', 'tile', [[0, 0], [34, 0], [34, 26], [0, 26]], 0], ['floor', 'wood', [[0, 9], [18, 9], [18, 26], [0, 26]], .02], ['block', 'base', [[-1, -1], [35, -1], [35, 27], [-1, 27]], .5, -.6],
    ['wall', [0, 0], [34, 0], [[16, 19, 'door'], [25, 29, 'window']]], ['wall', [0, 0], [0, 26], [[13, 17, 'window']]], ['wall', [0, 26], [34, 26], [[5, 9, 'window'], [24, 28, 'high']]], ['wall', [34, 0], [34, 26], []], ['wall', [0, 9], [34, 9], [[16, 21, 'gap']]], ['wall', [18, 9], [18, 26], [[2, 6, 'white']]],
    ['box', '#9c5a30', [4, 17], [3, 8, 2], 0, 0], ['mat', 'rug', [10, 17], [8, 7], .04, false], ['box', '#4b2620', [26, 24.5], [12, 2, 3], 0, 0], ['post', '#8a5c35', [31, 12], 2, .3, 2.5, 2], ['rail', '#6b3a22', [14, 1, 3], [14, 8, 3], .2], ['box', 'stone', [13, 25.3], [5, 1, 6], 0, 0]] }
export const site = {
  '/house/read': { house }, '/house/save': { house },
  '/calendar/read': { calendar: null }, '/calendar/save': {}, '/calendar/connect': { done: true },
  '/settings/read': { settings: null }, '/settings/save': {}, '/cameras/read': { cameras: ['camera.driveway'] }, '/cameras/save': {}, '/activity/start': { visit: '00000000-0000-4000-8000-000000000000' }, '/activity/beat': {}, '/activity/read': { since: now - 200 * hour, people: { u2: { signedIn: now - 50 * hour, week: 900, last: { started: now - 9 * hour, seconds: 300 } } }, visits: [{ started: now - 9 * hour, seconds: 300, events: [{ at: now - 9 * hour, kind: 'page', what: 'solar' }] }] },
  '/map/read': { map: { show: {}, floors: [{ id: 'f1', name: 'Downstairs', plan: 'a', ratio: 1.3, pale: true, spots: {}, rooms: [{ area: 'living', parts: [[.08, .1, .34, .45]] }, { area: 'kitchen', parts: [[.42, .1, .28, .32]] }, { area: 'entry', parts: [[.42, .42, .28, .28], [.5, .7, .12, .12]] }, { area: 'garage', parts: [[.7, .3, .24, .48]] }] }, { id: 'f2', name: 'Upstairs', plan: 'b', ratio: 1.3, pale: false, spots: {}, rooms: [{ area: 'office', parts: [[.12, .2, .26, .4]] }, { area: 'bedroom', parts: [[.38, .2, .3, .5]] }, { area: 'workshop', parts: [[.68, .2, .22, .35]] }] }] } },
}

// Answers one message. tell sends something back. calls keeps what the page asked for.
export function practiceHome({ admin = true, view = false } = {}) {
  const calls = [], heard = [], own = {}, watching = [], listing = new Map(), feeds = []; let handler = 0, listening = null
  return { calls, heard, own, sun(state) { for (const [id, tell] of feeds) tell({ id, type: 'event', event: { c: { 'sun.sun': { '+': { s: state, lc: now / 1000 } } } } }) }, answer(raw, tell) {
    if (typeof raw !== 'string') { const b = new Uint8Array(raw); heard.push(b.length); if (b.length === 1 && listening) { const id = listening; listening = null; tell({ id, type: 'event', event: { type: 'stt-end', data: { stt_output: { text: 'which lights are on' } } } }); tell({ id, type: 'event', event: { type: 'run-end', data: null } }) } return }
    for (const q of [JSON.parse(raw)].flat()) {
      if (q.type === 'auth') { tell({ type: 'auth_ok', ha_version: '2026.12.3' }); continue }
      calls.push(q); const ok = result => tell({ id: q.id, type: 'result', success: true, result }), ev = (type, data = null) => tell({ id: q.id, type: 'event', event: { type, data } }), reg = q.type.match(/^config\/(\w+)_registry\/list$/)?.[1]
      if (reg) ok(registry[reg])
      else if (q.type === 'get_config') ok({ unit_system: { temperature: '°F' }, location_name: 'Practice' })
      else if (q.type === 'auth/current_user') ok({ id: 'u1', name: 'Alex Practice', is_admin: admin, is_owner: admin })
      else if (q.type === 'assist_pipeline/pipeline/list') ok({ preferred_pipeline: 'p1', pipelines: [{ id: 'p1', name: 'Practice assistant', stt_engine: 'stt.x', tts_engine: null, conversation_engine: 'conversation.x', language: 'en' }] })
      else if (q.type === 'subscribe_entities') { feeds.push([q.id, tell]); ok(null); tell({ id: q.id, type: 'event', event: { a: Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { s: s.state, a: s.attributes, c: 'c', lc: now / 1000 - 3600 }])) } }) }
      else if (q.type === 'recorder/statistics_during_period') { const start = Date.parse(q.start_time), end = Date.parse(q.end_time), by = { '5minute': 300000, hour: 3600000, day: 86400000, week: 604800000, month: 2592000000 }[q.period], rows = []; for (let t = Math.ceil(start / by) * by; t < end; t += by) { const h = new Date(t).getHours() + new Date(t).getMinutes() / 60; rows.push({ start: t, end: t + by, mean: Math.max(0, Math.sin((h - 6.5) / 12 * Math.PI)) * 1.6 * (.85 + .15 * Math.sin(t / 2e6)) }) } ok(Object.fromEntries(q.statistic_ids.map(i => [i, kept[i] ? rows.map(r => ({ ...r, mean: kept[i] * (1 + .12 * Math.sin(new Date(r.start).getDate() * 2.1 + i.length)) })) : rows]))) }
      // What Home Assistant keeps for one person, such as their order of the lights.
      else if (q.type === 'frontend/subscribe_user_data') { watching.push([q.id, q.key, tell]); tell({ id: q.id, type: 'event', event: { value: own[q.key] ?? null } }); ok(null) }
      else if (q.type === 'frontend/set_user_data') { own[q.key] = q.value; for (const [id, key, say] of watching) if (key === q.key) say({ id, type: 'event', event: { value: q.value } }); ok(null) }
      else if (q.type === 'history/history_during_period') ok({ 'binary_sensor.kitchen_motion': [{ s: 'on', lu: now / 1000 - 400 }, { s: 'off', lu: now / 1000 - 300 }], 'event.driveway_motion': [{ s: new Date(now - 120000).toISOString(), lu: now / 1000 - 120, a: states['event.driveway_motion'].attributes }] })
      else if (q.type === 'weather/subscribe_forecast') { ok(null); tell({ id: q.id, type: 'event', event: { type: q.forecast_type, forecast: coming } }) }
      else if (q.type === 'todo/item/subscribe') { const say = () => tell({ id: q.id, type: 'event', event: { items: todos[q.entity_id].map(([uid, summary, status = 'needs_action']) => ({ uid, summary, status })) } }); listing.set(q.entity_id, say); ok(null); say() }
      else if (q.type === 'call_service' && q.domain === 'todo' && !view) { const id = [q.target.entity_id].flat()[0]; for (const item of todos[id]) if (item[0] === q.service_data.item) item[2] = q.service_data.status; ok({ context: {} }); listing.get(id)?.() }
      else if (q.type === 'config/auth/list') ok(people)
      else if (q.type === 'calendar/event/subscribe') { ok(null); tell({ id: q.id, type: 'event', event: { events: calendars[q.entity_id].filter(e => +new Date(e.end) > Date.parse(q.start) && +new Date(e.start) < Date.parse(q.end)) } }) }
      else if (q.type === 'camera/capabilities') ok({ frontend_stream_types: view ? [] : ['web_rtc'] })
      else if (q.type === 'camera/webrtc/get_client_config') ok({ configuration: {} })
      else if (q.type === 'camera/webrtc/offer') { ok(null); tell({ id: q.id, type: 'event', event: { type: 'session', session_id: 's' } }); tell({ id: q.id, type: 'event', event: { type: 'answer', answer: 'practice' } }) }
      else if (q.type === 'config_entries/get') ok([{ title: 'Practice hub', domain: 'hue', state: 'loaded' }, { title: 'Old bridge', domain: 'insteon', state: 'setup_retry' }, { title: 'Printers', domain: 'bambu_lab', state: 'loaded' }])
      else if (q.type === 'call_service') view ? tell({ id: q.id, type: 'result', success: false, error: { code: 'unauthorized', message: 'Unauthorized' } }) : ok({ context: {} })
      else if (q.type === 'assist_pipeline/run') {
        ok(null)
        if (q.start_stage === 'stt') { ev('run-start', { runner_data: { stt_binary_handler_id: ++handler, timeout: 300 } }); listening = q.id; ev('stt-start', {}) }
        else { ev('run-start', { runner_data: {} }); ev('intent-start', {}); setTimeout(() => { ev('intent-end', { intent_output: { conversation_id: 'talk1', response: { response_type: 'query_answer', speech: { plain: { speech: 'Living Room Lamp, Living Room Ceiling, Kitchen Island, Office Desk and Workshop Bench are on.' } } } } }); ev('run-end') }, 60) }
      } else ok(null)
    }
  } }
}

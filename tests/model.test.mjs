import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { buildPrinters, buildRooms, controlsFor, describe, litLights, minutesLeft, normalizeAddress, plainColor, printerFacts, printerPicture, printerScene, printerSwitches, printerView, roomSummary } from '../public/model.js'

const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes: { friendly_name: entity_id.split('.')[1], ...attributes } })
const map = (...list) => Object.fromEntries(list.map(s => [s.entity_id, s]))
const ent = (entity_id, device_id, more = {}) => ({ entity_id, device_id, area_id: null, hidden_by: null, disabled_by: null, entity_category: null, translation_key: null, original_name: null, ...more })

test('only Nabu Casa addresses are accepted', () => {
  assert.equal(normalizeAddress(' https://ABC123.ui.nabu.casa/lovelace?x=1 '), 'https://abc123.ui.nabu.casa')
  for (const bad of ['', 'example.com', 'https://evil.com/abc.ui.nabu.casa', 'abc.ui.nabu.casa.evil.com', 'a.b.ui.nabu.casa', 'user@abc.ui.nabu.casa', 'abc.ui.nabu.casa:8123']) assert.equal(normalizeAddress(bad), null, bad)
})

test('opening and unlocking ask first; closing and locking do not', () => {
  const c = (s, label) => controlsFor(s).find(x => x.label === label)
  assert.ok(c(st('lock.front', 'locked'), 'Unlock').confirm)
  assert.ok(!c(st('lock.front', 'unlocked'), 'Lock').confirm)
  for (const device_class of ['garage', 'door', 'gate']) {
    assert.ok(c(st('cover.g', 'closed', { supported_features: 15, device_class }), 'Open').confirm)
    assert.equal(controlsFor(st('cover.g', 'closed', { supported_features: 15, device_class })).some(x => x.kind === 'range'), false, 'a slider would skip the question')
  }
  assert.ok(!c(st('cover.blind', 'closed', { supported_features: 15, device_class: 'blind' }), 'Open').confirm)
  assert.ok(c(st('valve.water', 'closed', { supported_features: 3 }), 'Open').confirm)
})

test('alarms and unavailable devices offer no control', () => {
  assert.deepEqual(controlsFor(st('alarm_control_panel.home', 'armed_away')), [])
  assert.equal(describe(st('light.a', 'unavailable')), 'Not responding')
})

const reg = {
  areas: [{ area_id: 'den', name: 'Den' }, { area_id: 'attic', name: 'Attic' }],
  devices: [{ id: 'd1', area_id: 'den' }, { id: 'p1', manufacturer: 'Bambu Lab', name: 'X1C', model: 'X1C', area_id: 'den' }, { id: 'a1', manufacturer: 'Bambu Lab', name: 'AMS', via_device_id: 'p1' }],
  entities: [ent('light.a', 'd1'), ent('light.moved', 'd1', { area_id: 'attic' }), ent('light.secret', 'd1', { hidden_by: 'user' }), ent('sensor.rssi', 'd1', { entity_category: 'diagnostic' }),
    ent('sensor.x_print_status', 'p1', { original_name: 'Print Status' }), ent('sensor.x_print_progress', 'p1', { original_name: 'Print Progress' }), ent('sensor.x_remaining_time', 'p1', { original_name: 'Remaining Time' }),
    ent('sensor.x_target_nozzle_temperature', 'p1', { original_name: 'Target Nozzle temperature' }), ent('sensor.x_nozzle_temperature', 'p1'), ent('button.x_pause', 'p1', { original_name: 'Pause' }), ent('button.x_stop', 'p1', { original_name: 'Stop' }), ent('sensor.x_ams_tray_1', 'a1', { original_name: 'Tray 1' })],
}
const states = map(st('light.a', 'on'), st('light.moved', 'off'), st('light.secret', 'on'), st('sensor.rssi', '-40'), st('switch.loose', 'on'),
  st('sensor.x_print_status', 'running'), st('sensor.x_print_progress', '40'), st('sensor.x_remaining_time', '1.5', { unit_of_measurement: 'h' }), st('sensor.x_target_nozzle_temperature', '220'), st('sensor.x_nozzle_temperature', '180'),
  st('button.x_pause', 'unknown'), st('button.x_stop', 'unknown'), st('sensor.x_ams_tray_1', 'PLA', { color: '#FF0000FF', empty: false, remain: 55 }))

test('rooms follow entity, then device, and leave out hidden, diagnostic and printer items', () => {
  const rooms = buildRooms(states, reg)
  assert.deepEqual(rooms.map(r => [r.name, r.controls]), [['Den', ['light.a']], ['Attic', ['light.moved']], ['Not in a room', ['switch.loose']]])
  assert.equal(roomSummary(rooms[0], states), '1 light on')
})

test('a light that stands for others is not counted, and Lights off leaves it alone', () => {
  const s = { ...states, 'light.home': st('light.home', 'on', { entity_id: ['light.a', 'light.moved'] }), 'light.old': st('light.old', 'on', { entity_id: ['light.gone'] }), 'scene.relax': st('scene.relax', 'unknown') }
  const none = buildRooms(s, reg).find(r => r.id === '')
  assert.ok(none.controls.includes('light.home'))
  assert.deepEqual(litLights(none, s), ['light.old'])
  assert.deepEqual(none.scenes, ['scene.relax'])
})

test('filament is grouped by unit when a printer has several', () => {
  const kid = (id, model, name_by_user = null) => ({ id, model, name: `X1C_${id}`, name_by_user, manufacturer: 'Bambu Lab', via_device_id: 'p1' })
  const many = { ...reg, devices: [...reg.devices, kid('ext', 'External Spool'), kid('ht', 'AMS HT', 'Drying unit')], entities: [...reg.entities, ent('sensor.e_external_spool', 'ext', { original_name: 'External spool' }), ent('sensor.ht_tray_1', 'ht', { original_name: 'Tray 1' })] }
  const s = { ...states, 'sensor.e_external_spool': st('sensor.e_external_spool', 'Empty', { empty: true }), 'sensor.ht_tray_1': st('sensor.ht_tray_1', 'Generic ABS', { name: 'Generic ABS', color: '#000000FF', remain: -1 }) }
  const [p] = buildPrinters(s, many)
  assert.deepEqual(p.units.map(u => [u.name, u.trays]), [['AMS', ['sensor.x_ams_tray_1']], ['Drying unit', ['sensor.ht_tray_1']], ['External spool', ['sensor.e_external_spool']]])
  assert.equal(printerView(p, s).trays[1].left, null)
})

test('a printer collects its own and its AMS values', () => {
  const [p, ...rest] = buildPrinters(states, reg)
  assert.equal(rest.length, 0)
  assert.equal(p.parts.nozzle, 'sensor.x_nozzle_temperature')
  assert.deepEqual(p.trays, ['sensor.x_ams_tray_1'])
  const v = printerView(p, states)
  assert.equal(v.status, 'Printing'); assert.equal(v.progress, 40); assert.equal(v.left, 90)
  assert.deepEqual(v.heats, [{ label: 'Nozzle', now: 180, goal: 220 }])
  assert.deepEqual([v.canPause, v.canResume, v.canStop], [true, false, true])
  assert.deepEqual([v.trays[0].color, v.trays[0].left], ['#FF0000', 55])
})

test('a printer out of reach shows no old progress and no controls', () => {
  const [p] = buildPrinters(states, reg), v = printerView(p, { ...states, 'sensor.x_print_status': st('sensor.x_print_status', 'unavailable') })
  assert.deepEqual([v.online, v.progress, v.canPause, v.canStop], [false, null, false, false])
})

test('only a model with its own picture gets one', async () => {
  assert.deepEqual(['X1C', 'X1 Carbon', 'Bambu Lab X1E', 'P1S', 'h3c', 'H2DPRO', 'H2D Pro', 'P2S', 'A1 mini', 'A1MINI', 'A2L', 'Another one', 'constructor', '', undefined].map(printerPicture), ['x1c', 'x1c', 'x1e', 'p1s', 'h3c', 'h2dpro', 'h2dpro', 'p2s', 'a1mini', 'a1mini', 'a2l', null, null, null, null])
})

test('the picture lights up with the printer’s own light, and never from an old value', () => {
  const more = [['light.x_chamber_light', 'on', { hidden_by: 'user' }], ['binary_sensor.x_door', 'off'], ['sensor.x_nozzle_size', '0.4'], ['sensor.x_nozzle_type', 'hardened_steel'], ['sensor.x_total_usage', '26.06'], ['sensor.x_part_fan_speed', '70'], ['sensor.x_exhaust_fan_speed', '0'], ['sensor.x_print_bed_type', 'textured_plate']]
  const s = { ...states, ...map(...more.map(([id, v]) => st(id, v))) }, [p] = buildPrinters(s, { ...reg, entities: [...reg.entities, ...more.map(([id, , x]) => ent(id, 'p1', x))] }), facts = s => Object.fromEntries(printerFacts(p, s).map(f => [f.label, f.value]))
  const lit = s => printerScene(p, s).chamber; assert.equal(lit(s), true); assert.deepEqual(p.lights, [], 'a hidden light stays out of the list')
  assert.deepEqual(facts(s), { 'Chamber light': 'On', Door: 'Closed', Fans: 'Part 70%', Plate: 'Textured plate', 'Nozzle size': '0.4 mm hardened steel', 'Total use': '26 hours' })
  assert.equal(lit({ ...s, 'light.x_chamber_light': st('light.x_chamber_light', 'off') }), false)
  assert.equal(facts({ ...s, 'light.x_chamber_light': st('light.x_chamber_light', 'unavailable') })['Chamber light'], undefined)
  for (const gone of ['offline', 'unavailable']) { const off = { ...s, 'sensor.x_print_status': st('sensor.x_print_status', gone) }; assert.equal(lit(off), false); assert.deepEqual(Object.keys(facts(off)), ['Nozzle size', 'Total use']) }
  const [plain] = buildPrinters(states, reg); assert.deepEqual([printerScene(plain, states).chamber, printerFacts(plain, states)], [false, []])
})

test('the heatbed light is its own light, red only while the bed still warms up', () => {
  const ids = ['light.x_chamber_light', 'light.x_heatbed_light', 'sensor.x_bed_temperature', 'sensor.x_bed_target_temperature'], full = { ...reg, entities: [...reg.entities, ...ids.map(id => ent(id, 'p1'))] }, hidden = { ...full, entities: full.entities.map(e => e.entity_id.startsWith('light.') ? { ...e, hidden_by: 'user' } : e) }
  const at = (chamber, bed, now, goal, status = 'running', reg = full) => { const s = { ...states, ...map(...ids.map((id, i) => st(id, [chamber, bed, now, goal][i])), st('sensor.x_print_status', status)) }, [p] = buildPrinters(s, reg); return { ...printerScene(p, s), facts: printerFacts(p, s).map(f => `${f.label}: ${f.value}`), near: printerSwitches(p).near } }
  const show = (...a) => { const s = at(...a); return [s.chamber, s.bed] }
  assert.deepEqual(show('on', 'off', 60, 60), [true, null]); assert.deepEqual(show('off', 'on', 60, 60), [false, 'blue']); assert.deepEqual(show('on', 'on', 59, 60), [true, 'blue']); assert.deepEqual(show('off', 'off', 20, 60), [false, null])
  assert.deepEqual(show('off', 'on', 31, 60), [false, 'red']); assert.deepEqual(show('off', 'on', 60, 0), [false, 'blue'], 'cooling down is not heating'); assert.deepEqual(show('on', 'on', 31, 60, 'offline'), [false, null], 'an old value never glows')
  assert.deepEqual(at('off', 'on', 31, 60, 'running', hidden).facts, ['Chamber light: Off', 'Heatbed light: On, bed is heating']); assert.deepEqual(at('on', 'unknown', 60, 60, 'running', hidden).facts, ['Chamber light: On'])
  assert.deepEqual([at('on', 'on', 60, 60).near, at('on', 'on', 60, 60).facts], [ids.slice(0, 2), []], 'both have a switch by the picture, so no line of their own')
  assert.deepEqual(printerSwitches({ lights: ['fan.x_part', 'light.x_heatbed_light', 'light.x_chamber_light'], glows: ids.slice(0, 2), parts: { bedLight: ids[1] } }), { near: ids.slice(0, 2), rest: ['fan.x_part'] })
})

test('the print head moves only during the printing itself', () => {
  const at = (status, stage) => { const s = { ...states, ...map(st('sensor.x_print_status', status), ...stage ? [st('sensor.x_current_stage', stage)] : []) }, [p] = buildPrinters(s, { ...reg, entities: [...reg.entities, ent('sensor.x_current_stage', 'p1')] }); return printerScene(p, s).moving }
  for (const stage of [undefined, 'printing', 'unknown']) assert.equal(at('running', stage), true)
  for (const [status, stage] of [['running', 'heatbed_preheating'], ['running', 'changing_filament'], ['running', 'paused_user'], ['pause', 'printing'], ['prepare'], ['finish'], ['failed'], ['idle'], ['offline'], ['unavailable']]) assert.equal(at(status, stage), false, `${status} ${stage}`)
})

test('a spool shows the color name Home Assistant gives, and none when there is none', () => {
  const [printer] = buildPrinters(states, reg), tray = more => printerView(printer, { ...states, 'sensor.x_ams_tray_1': st('sensor.x_ams_tray_1', 'PLA', { color: '#0A2989FF', ...more }) }).trays[0]
  assert.deepEqual([tray({ color_name: 'Blue' }).colorName, tray({ color_name: 'Blue' }).code], ['Blue', '#0A2989'])
  assert.equal(tray({}).colorName, ''); assert.equal(tray({ empty: true, color_name: 'Blue' }).colorName, '')
})

test('a spool with no name gets the closest plain color', () => {
  assert.deepEqual(['#000000', '#161616', '#F5F5F5', '#1F5FBF', '#DE4343', '#7D6556'].map(plainColor), ['Black', 'Black', 'White', 'Blue', 'Red', 'Light brown'])
})

test('remaining time is read in its own unit', () => {
  for (const [n, unit, want] of [['90', 'min', 90], ['1.5', 'h', 90], ['120', 's', 2], ['unknown', 'min', null]]) assert.equal(minutesLeft(st('sensor.r', n, { unit_of_measurement: unit })), want)
})

test('the page can only talk to Nabu Casa, and holds no addresses or secrets', async () => {
  const read = f => readFile(new URL(`../${f}`, import.meta.url), 'utf8')
  const csp = (await read('public/_headers')).match(/Content-Security-Policy: (.*)/)[1]
  assert.match(csp, /default-src 'none'; script-src 'self';/)
  assert.match(csp, /connect-src 'self' https:\/\/\*\.ui\.nabu\.casa wss:\/\/\*\.ui\.nabu\.casa;/)
  for (const f of ['public/app.js', 'public/auth.js', 'public/model.js', 'public/lights.js', 'public/solar.js', 'public/bed.js', 'public/chart.js', 'public/power.js', 'public/periods.js', 'public/temperature.js', 'public/dashboard.js', 'public/camera.js', 'public/activity.js', 'public/settings.js', 'public/custom.js', 'public/updates.js', 'public/updateview.js', 'src/updates.mjs', 'src/settings.mjs', 'public/index.html', 'src/worker.mjs', 'src/activity.mjs']) {
    const text = await read(f)
    assert.doesNotMatch(text, /\b\d{1,3}(\.\d{1,3}){3}\b|innerHTML|console\.|[a-z0-9]{20,}\.ui\.nabu/)
  }
  assert.doesNotMatch(await read('wrangler.jsonc'), /"(d1_databases|kv_namespaces|vars|services|r2_buckets)"/)
})

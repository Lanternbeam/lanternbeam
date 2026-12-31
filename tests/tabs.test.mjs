import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRooms } from '../public/model.js'
import { buildLights, byFloor } from '../public/lights.js'
import { buildBeds, nightRequests, nightsOf } from '../public/bed.js'
import { niceTop } from '../public/chart.js'
import { buildSolar, energyBars, energyRequests, lineEnergy, powerLine, recentRequest, solarNow } from '../public/solar.js'
import { cuts, PARTS, period, pickPart, RANGES, setPart, setRange, shownRange, step } from '../public/periods.js'
import { buildTemps, goalOf, readHumidity, readTemp, showHumidity, showTemp } from '../public/temperature.js'
import { buildStations, drawNow, listPlugs, onTime, stretches, useBars, useRequests } from '../public/power.js'

const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes: { friendly_name: entity_id.split('.')[1], ...attributes } })
const map = (...list) => Object.fromEntries(list.map(s => [s.entity_id, s]))
const ent = (entity_id, device_id, more = {}) => ({ entity_id, device_id, area_id: null, hidden_by: null, disabled_by: null, entity_category: null, original_name: null, ...more })
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`)

test('lights are grouped by room, and a floor comes from Home Assistant, the room name or a zone', () => {
  const area = (area_id, name, floor_id = null) => ({ area_id, name, floor_id })
  const reg = {
    floors: [{ floor_id: 'f2', name: '2nd Floor', level: 2 }, { floor_id: 'f1', name: '1st Floor', level: 1 }],
    areas: [area('office', 'Office', 'f1'), area('hall', '2nd Floor Hallway'), area('den', 'Den'), area('kitchen', 'Kitchen')], devices: [],
    entities: [ent('light.office', null, { area_id: 'office' }), ent('light.hall', null, { area_id: 'hall' }), ent('light.den', null, { area_id: 'den' }), ent('light.den2', null, { area_id: 'den' }), ent('light.den_group', null, { area_id: 'den' }), ent('light.kitchen', null, { area_id: 'kitchen' }), ent('light.hidden', null, { area_id: 'den', hidden_by: 'user' })],
  }
  const s = map(...['office', 'hall', 'den', 'den2', 'kitchen', 'hidden', 'loose'].map(n => st('light.' + n, 'on')), st('light.den_group', 'on', { entity_id: ['light.den', 'light.den2'] }), st('light.up', 'on', { friendly_name: 'Upstairs', entity_id: ['light.den', 'light.den2'] }), st('switch.fan', 'on'))
  const { floors, rooms, unplaced } = buildLights(s, reg)
  assert.deepEqual(floors.map(f => f.name), ['1st Floor', '2nd Floor'])
  assert.deepEqual(rooms.map(r => [r.name, r.floor, r.lights.length, r.group]), [['2nd Floor Hallway', 'f2', 1, null], ['Den', 'f2', 2, 'light.den_group'], ['Kitchen', null, 1, null], ['Office', 'f1', 1, null], ['Not in a room', null, 1, null]])
  assert.deepEqual(unplaced.map(r => r.name), ['Kitchen', 'Not in a room'])
})

const W = { unit_of_measurement: 'W', device_class: 'power' }
const solarReg = {
  areas: [], floors: [], devices: [{ id: 'i1', manufacturer: 'Enphase', model: 'Inverter' }, { id: 'i2', manufacturer: 'Enphase', model: 'Inverter' }, { id: 'e', manufacturer: 'Enphase', model: 'Envoy, phases: 2' }],
  entities: [ent('sensor.i1', 'i1'), ent('sensor.i2', 'i2'), ent('sensor.e_made', 'e', { original_name: 'Current power production' }), ent('sensor.e_net', 'e', { original_name: 'Current net power consumption' }), ent('sensor.e_today', 'e', { original_name: 'Energy production today' }), ent('sensor.e_life', 'e', { original_name: 'Lifetime energy production' })],
}
const solarStates = map(st('sensor.i1', '3000', W), st('sensor.i2', '1000', W), st('sensor.e_made', '2', { unit_of_measurement: 'kW' }), st('sensor.e_net', '-3', { unit_of_measurement: 'kW' }), st('sensor.e_today', '37000', { unit_of_measurement: 'kWh' }), st('sensor.e_life', '37', { unit_of_measurement: 'MWh' }))

test('solar adds up the inverters, and flags an Envoy that reads low', () => {
  const solar = buildSolar(solarStates, solarReg), n = solarNow(solar, solarStates)
  assert.equal(n.made, 4); assert.equal(n.home, 1); assert.equal(n.low, 0.5)
  assert.equal(n.today, null, 'a lifetime total is not today’s')
  const half = solarNow(solar, { ...solarStates, 'sensor.i2': st('sensor.i2', 'unavailable', W) })
  assert.deepEqual([half.made, half.reporting, half.count], [3, 1, 2])
  assert.equal(buildSolar({}, solarReg), null)
  assert.deepEqual(buildRooms(solarStates, solarReg), [], 'solar readings have their own tab')
})

test('the power line adds inverters and keeps the last value when one skips a reading', () => {
  const step = 300000, now = new Date(3 * step), points = powerLine({ a: [{ start: 0, mean: 1 }, { start: step, mean: 2 }], b: [{ start: 0, mean: 1 }] }, 4, now)
  assert.deepEqual(points.map(p => p.v), [2, 3, 4])
  near(lineEnergy([{ t: 0, v: 2 }, { t: 3600000, v: 4 }]), 3)
})

test('solar energy for a month and a year adds up to the same hours, whatever the breakdown', () => {
  const now = new Date(2026, 11, 27, 12, 0), H = 3600000, start = +new Date(2026, 11, 25), hours = (+now - start) / H - 1
  const hourly = Array.from({ length: hours }, (_, i) => ({ start: start + i * H, mean: 2 })), recent = Array.from({ length: 12 }, (_, i) => ({ start: start + (hours * 12 + i) * 300000, mean: 2 })), two = a => ({ a, b: a }), sum = r => r.bars.reduce((s, b) => s + (b.v || 0), 0)
  for (const by of ['hour', 'day', 'week']) near(sum(energyBars(by, period('month', +now), { hourly: two(hourly), recent: two(recent) })), 240)
  const days = energyBars('day', period('week', start), { hourly: two(hourly), recent: two(recent) })
  assert.deepEqual(days.bars.map(b => b.v), [null, null, null, null, null, 96, 96]); assert.equal(days.first, start)
  const daily = [25, 26, 27].map(d => ({ start: +new Date(2026, 11, d), mean: 2 }))
  for (const by of ['day', 'week', 'month']) near(sum(energyBars(by, period('year', +now), { daily: two(daily), hours: { a: hourly }, recent: two(recent) })), 240)
})

test('solar history asks only for averages in kW, and never for every panel hour by hour for a year', () => {
  const now = new Date(2026, 11, 27, 12, 30), ids = ['sensor.i1', 'sensor.i2'], all = ['day', 'week', 'month', 'year'].map(r => energyRequests(period(r, +now), ids, now))
  for (const q of [recentRequest(6, ids, now), ...all.flatMap(Object.values)]) { assert.equal(q.type, 'recorder/statistics_during_period'); assert.deepEqual(q.units, { power: 'kW' }) }
  assert.deepEqual(all.map(a => Object.keys(a)), [['hourly', 'recent'], ['hourly', 'recent'], ['hourly', 'recent'], ['daily', 'hours', 'recent']]); assert.equal(all[3].hours.statistic_ids.length, 1)
  assert.deepEqual(Object.keys(energyRequests(period('month', +new Date(2026, 10, 5)), ids, now)), ['hourly'])
  const look = { date: +now, range: 'day', by: 'hour' }, year = setRange(look, 'year', true)
  assert.deepEqual([year.by, setRange(look, 'year').by], ['month', 'hour']); assert.equal(shownRange(setPart(year, 'hour', true)), 'month', 'hourly comes back to the month')
})

test('a Sleep Number bed is split by sleeper and by side', () => {
  const names = ['Main Pat Is In Bed', 'Main Pat SleepNumber', 'Main Pat Firmness', 'Main Pat Favorite Firmness', 'Main Pat Heart Rate Average', 'Main Pat Heart Rate Variability', 'Main Left Head Position', 'Main Right Foot Position', 'Main Foundation Preset Left', 'Main Pause Mode', 'Main Calibrate', 'Main Light 3']
  const kinds = ['binary_sensor', 'sensor', 'number', 'number', 'sensor', 'sensor', 'number', 'number', 'select', 'switch', 'button', 'light']
  const entities = names.map((n, i) => ent(`${kinds[i]}.x${i}`, 'b', { platform: 'sleepiq', original_name: 'SleepNumber ' + n })), s = map(...entities.map(e => st(e.entity_id, '1')))
  const reg = { areas: [], devices: [{ id: 'b', name: 'Main' }], entities }, [bed] = buildBeds(s, reg)
  assert.deepEqual(bed.people, [{ name: 'Pat', parts: { inBed: 'binary_sensor.x0', number: 'sensor.x1', firmness: 'number.x2', favorite: 'number.x3', heart: 'sensor.x4', variability: 'sensor.x5' } }])
  assert.deepEqual(bed.sides, [{ name: 'Left', parts: { head: 'number.x6', preset: 'select.x8' }, title: 'Left side' }, { name: 'Right', parts: { foot: 'number.x7' }, title: 'Right side' }])
  assert.deepEqual(bed.rest.map(r => r.name), ['Privacy mode', 'Calibrate', 'Under-bed light'])
  assert.deepEqual(buildRooms(s, reg).flatMap(r => [...r.controls, ...(r.readings || [])]), [], 'the bed has its own tab')
})

test('each sleeper is lined up with their own side, and its controls stay on that side', () => {
  const names = ['Zoe Firmness', 'Ann Firmness', 'Left Head Position', 'Right Head Position', 'Foundation Preset Left', 'Foundation Preset Right']
  const entities = names.map((n, i) => ent(`number.${n.toLowerCase().replaceAll(' ', '_')}`, 'b', { platform: 'sleepiq', original_name: 'SleepNumber Main ' + n })), s = map(...entities.map(e => st(e.entity_id, '1')))
  const reg = { areas: [], devices: [{ id: 'b', name: 'Main' }], entities }, [bed] = buildBeds(s, reg, { b: 'Ann' })
  assert.equal(bed.paired, true)
  assert.deepEqual(bed.people.map(p => [p.name, p.parts.firmness]), [['Zoe', 'number.zoe_firmness'], ['Ann', 'number.ann_firmness']])
  assert.deepEqual(bed.sides.map(x => [x.title, x.parts.head, x.parts.preset]), [['Zoe’s side (Left)', 'number.left_head_position', 'number.foundation_preset_left'], ['Ann’s side (Right)', 'number.right_head_position', 'number.foundation_preset_right']])
  for (const right of [undefined, {}, { b: 'Someone else' }]) { const [plain] = buildBeds(s, reg, right); assert.equal(plain.paired, false); assert.deepEqual(plain.sides.map(x => x.title), ['Left side', 'Right side'], 'no side is guessed') }
})

test('each day gets its own night, not one left over from the day before', () => {
  const at = (d, h) => +new Date(2026, 11, d, h), person = { name: 'Pat', parts: { slept: 'sensor.s', wake: 'sensor.w', number: 'sensor.n' } }, now = new Date(2026, 11, 27, 12), week = period('week', at(24, 0)), wide = { start: at(20, 0), end: at(29, 0) }
  const hourly = { 'sensor.s': [[26, 20, 8.7], [26, 23, 8.7], [27, 0, 8.7]].map(([d, h, mean]) => ({ start: at(d, h), mean })), 'sensor.n': [{ start: at(24, 5), mean: 45 }] }
  const times = { 'sensor.w': [{ s: new Date(at(26, 7)).toISOString(), lu: at(26, 20) / 1000 }, { s: 'unknown', lu: at(26, 21) / 1000 }] }
  const read = states => nightsOf(person, wide, { hourly, times }, states, now).map(d => d.night), before = read({})
  assert.deepEqual(before.slice(3), [null, { number: 45 }, null, { slept: 8.7, wake: times['sensor.w'][0].s }, null, null], 'the value still showing after midnight is not the 27th')
  const woke = new Date(at(27, 9)).toISOString()
  assert.deepEqual(read({ 'sensor.s': st('sensor.s', '4.2'), 'sensor.w': st('sensor.w', woke) })[7], { slept: 4.2, wake: woke })
  assert.equal(read({ 'sensor.s': st('sensor.s', '8.7'), 'sensor.w': st('sensor.w', times['sensor.w'][0].s) })[7], null)
  assert.deepEqual(Object.values(nightRequests([person], week, now)).map(q => q.type), ['recorder/statistics_during_period', 'history/history_during_period']); assert.deepEqual(nightRequests([person], period('week', at(27, 0) + 9e8), now), {})
})

test('chart scales end on round numbers', () => {
  for (const v of [0, 0.3, 9.7, 46, 1240]) { const { top, step } = niceTop(v); assert.ok(top >= v && top > 0 && Math.abs(top / step - Math.round(top / step)) < 1e-9, String(v)) }
})

test('each printer plug goes with its printer, and one that is shared by choice comes last with both', () => {
  const printer = model => ({ id: model, name: `Bambu ${model}`, model }), printers = [printer('H3C'), printer('P1S'), printer('X1C')]
  const plug = (id, name) => ({ id, name, manufacturer: 'Shelly' }), on = (d, more = {}) => [ent(`switch.${d}`, d, more), ent(`sensor.${d}_power`, d), ent(`sensor.${d}_energy_returned`, d), ent(`sensor.${d}_energy`, d)]
  const reg = { areas: [], devices: [plug('a', 'X1C Power'), plug('b', 'H3C Power'), plug('c', 'Desk lamp'), { id: 'n', name: 'X1C lamp', manufacturer: 'Other' }], entities: [...on('a'), ...on('b'), ...on('c'), ent('switch.n', 'n')] }
  const s = map(...reg.entities.map(e => st(e.entity_id, '1', { friendly_name: e.entity_id === 'switch.a' ? 'X1C Power' : e.entity_id, ...(/power$/.test(e.entity_id) ? W : /energy/.test(e.entity_id) ? { device_class: 'energy', unit_of_measurement: 'kWh' } : {}) })))
  assert.deepEqual(buildStations(s, reg, printers, { P1S: 'switch.a' }).map(x => [x.plug.id, x.plug.power, x.plug.energy, x.printers.map(p => p.model)]), [['switch.b', 'sensor.b_power', 'sensor.b_energy', ['H3C']], ['switch.a', 'sensor.a_power', 'sensor.a_energy', ['P1S', 'X1C']]])
  const by = (chosen, list = printers) => Object.fromEntries(buildStations(s, reg, list, chosen).flatMap(x => x.printers.map(p => [p.id, x.plug?.id || null])))
  assert.deepEqual(by({}), { H3C: 'switch.b', X1C: 'switch.a', P1S: null }); assert.deepEqual(by({ X1C: '', H3C: 'switch.c' }), { H3C: 'switch.c', X1C: null, P1S: null })
  assert.deepEqual(by({ X1C: 'switch.gone' }).X1C, null); assert.deepEqual(listPlugs(s, reg).map(p => p.id), ['switch.b', 'switch.c', 'switch.a'])
  const twins = [{ id: 't1', name: 'Upstairs', model: 'X1C' }, { id: 't2', name: 'Downstairs', model: 'X1C' }]
  assert.deepEqual(by({}, twins), { t1: 'switch.a', t2: null }, 'two printers of one model never share a plug by guessing')
  assert.deepEqual(buildStations({}, reg, printers).map(x => [x.plug, x.printers[0].model]), [[null, 'H3C'], [null, 'P1S'], [null, 'X1C']])
  const own = { areas: [], devices: [{ id: 'e', manufacturer: 'Enphase' }], entities: [ent('switch.e', 'e')] }, e = map(st('switch.e', 'on'))
  assert.equal(buildRooms(e, own).length, 0); assert.equal(buildRooms(e, own, new Set(), ['solar']).length, 1, 'equipment turned off in Settings is listed with the rooms')
  assert.deepEqual(buildRooms(s, reg, new Set(['a', 'b'])).flatMap(r => r.controls), ['switch.c', 'switch.n'], 'printer plugs are not also in Rooms')
})

test('energy use is not counted twice where hour and 5-minute totals meet', () => {
  const now = new Date(2026, 11, 27, 12, 30), H = 3600000, today = +new Date(2026, 11, 27), year = period('year', +now), day = period('day', +now)
  const data = { hourly: { e: Array.from({ length: 36 }, (_, i) => ({ start: today + (i - 24) * H, change: 0.1 })) }, recent: { e: Array.from({ length: 18 }, (_, i) => ({ start: today + 11 * H + i * 300000, change: 0.01 })) } }
  for (const by of ['hour', 'day', 'week', 'month']) near(useBars(by, 'e', year, data).bars.reduce((s, b) => s + (b.v || 0), 0), 3.66)
  const hours = useBars('hour', 'e', day, data).bars
  assert.equal(hours.length, 24); near(hours[12].v, 0.06); near(hours[11].v, 0.1); assert.equal(hours[13].v, null)
  const asks = r => Object.keys(useRequests('e', r, now))
  assert.deepEqual(asks(year), ['hourly', 'recent']); assert.deepEqual(asks(period('day', +new Date(2026, 11, 20))), ['hourly'], 'a past day needs nothing recent'); assert.deepEqual(asks(period('day', +new Date(2027, 0, 5))), [])
})

test('a picked month, week or day breaks down exactly into its parts', () => {
  const dec = period('month', +new Date(2026, 11, 20)), week = cuts('week', dec), sum = l => l.reduce((s, p) => s + p.end - p.start, 0)
  assert.equal(week.length, 5); assert.equal(new Date(week[0].end).getDate(), 6, 'the first week is cut at the start of the month')
  for (const by of ['week', 'day', 'hour']) assert.equal(sum(cuts(by, dec)), dec.end - dec.start)
  assert.equal(cuts('day', dec).length, 31); assert.equal(cuts('hour', period('day', +new Date(2026, 11, 26))).length, 24)
  // The clocks change on March 8 and November 1, 2026, in Chicago. Days there have 23 and 25 hours.
  for (const d of [new Date(2026, 2, 8), new Date(2026, 10, 1)]) { const p = period('day', +d); assert.equal(sum(cuts('hour', p)), p.end - p.start) }
})

test('any date can be totalled by day, week, month or year and shown in any breakdown', () => {
  const date = +new Date(2026, 11, 25), look = { date, range: 'day', by: 'hour' }
  for (const [range] of RANGES) for (const [by] of PARTS) { const l = { date, range, by }, p = period(shownRange(l), date); assert.ok(p.start <= date && p.end > date); assert.ok(cuts(by, p).length > 1, `${range} ${by} compares more than one bar`) }
  assert.equal(shownRange({ ...look, by: 'day' }), 'week', 'daily for one day shows its week'); assert.equal(shownRange({ ...look, by: 'hour' }), 'day', 'and hourly returns to the day')
  assert.deepEqual([setRange(look, 'month').by, setRange({ ...look, range: 'month', by: 'day' }, 'day').by, setRange({ ...look, range: 'year', by: 'month' }, 'week').by], ['hour', 'hour', 'day'])
  const bar = by => { const l = pickPart({ date, range: 'year', by }, { by, start: +new Date(2026, 11, 1) }); return [l.range, l.by, new Date(l.date).getDate()] }
  assert.deepEqual(['month', 'week', 'day'].map(bar), [['month', 'day', 1], ['week', 'day', 1], ['day', 'hour', 1]])
})

test('arrows move by the length shown, and coming back to the running period picks today', () => {
  const now = +new Date(2026, 11, 27, 13), look = { date: now, range: 'month', by: 'day' }, nov = step(look, true, now)
  assert.equal(new Date(nov.date).getMonth(), 10); assert.equal(step(nov, false, now).date, now)
  assert.equal(new Date(step({ date: now, range: 'day', by: 'hour' }, true, now).date).getDate(), 26)
})

test('the combined draw adds every adapter that answers', () => {
  const s = map(st('sensor.a', '19.4', W), st('sensor.b', '12.7', W)), stations = ['a', 'b'].map(x => ({ plug: { power: 'sensor.' + x }, printers: [] }))
  near(drawNow(stations, s).total, 32.1)
  const one = drawNow(stations, { ...s, 'sensor.b': st('sensor.b', 'unavailable', W) }); near(one.total, 19.4); assert.equal(one.missing, 1)
  assert.equal(drawNow(stations, {}).total, null)
})

test('on and off stretches are listed newest first, and a restart does not split one', () => {
  const now = new Date(2026, 11, 27, 12), at = h => (+now - h * 3600000) / 1000
  const list = stretches([{ s: 'on', lu: at(20) }, { s: 'unavailable', lu: at(15) }, { s: 'on', lu: at(14.95) }, { s: 'off', lu: at(10) }, { s: 'on', lu: at(2) }], now)
  assert.deepEqual(list.map(x => [x.state, Math.round((x.end - x.start) / 3600000), x.now, x.open]), [['on', 2, true, false], ['off', 8, false, false], ['on', 10, false, true]])
  assert.equal(onTime(list, +now - 12 * 3600000, +now), 4 * 3600000)
  assert.deepEqual(stretches(undefined, now), [])
})

test('temperatures are grouped by room, with equipment apart and one unit', () => {
  const t = (id, state, name, unit = '°F', more = {}) => st(id, state, { friendly_name: name, unit_of_measurement: unit, device_class: 'temperature', ...more })
  const serial = 'X1_01AB23C456789012_HotendRack'
  const states = map(
    t('sensor.door_temperature', '60.08', 'Front Door sensor Temperature'), t('sensor.media_temperature', 'unavailable', 'Media Room sensor Temperature'),
    t('sensor.x1_bed_temperature', '23', 'X1 Bed temperature', '°C'), t('sensor.x1_bed_target_temperature', '60', 'X1 Bed target temperature', '°C'),
    t('sensor.rack_tool_10_temperature', '75.2', `${serial} Tool 10 temperature`), t('sensor.rack_tool_10_target_temperature', '32', `${serial} Tool 10 target temperature`), t('sensor.rack_tool_2_temperature', '75.2', `${serial} Tool 2 temperature`),
    t('sensor.plug_temperature', '100', 'Plug temperature'), t('sensor.hidden_temperature', '1', 'Hidden'), st('sensor.humidity', '40', { unit_of_measurement: '%' }),
    st('climate.den', 'heat', { friendly_name: 'Den', current_temperature: 70, temperature: 72 }), st('weather.home', 'sunny', { temperature: 10, temperature_unit: '°C' }))
  const device = (id, more) => ({ id, area_id: null, name: id, name_by_user: null, manufacturer: 'Signify', ...more })
  const reg = {
    areas: [{ area_id: 'studio', name: 'Studio' }, { area_id: 'entry', name: 'Entry' }, { area_id: 'den', name: 'Den' }],
    devices: [device('door', { area_id: 'entry' }), device('media'), device('X1', { area_id: 'studio', manufacturer: 'Bambu Lab' }), device('rack', { name: serial, manufacturer: 'Bambu Lab', via_device_id: 'X1' })],
    entities: [ent('sensor.door_temperature', 'door'), ent('sensor.media_temperature', 'media'), ent('sensor.x1_bed_temperature', 'X1'), ent('sensor.x1_bed_target_temperature', 'X1'),
      ent('sensor.rack_tool_10_temperature', 'rack'), ent('sensor.rack_tool_10_target_temperature', 'rack'), ent('sensor.rack_tool_2_temperature', 'rack'),
      ent('sensor.plug_temperature', null, { entity_category: 'diagnostic' }), ent('sensor.hidden_temperature', null, { hidden_by: 'user' }), ent('climate.den', null, { area_id: 'den' })],
  }
  const { rooms, gear } = buildTemps(states, reg)
  assert.deepEqual(rooms.map(r => [r.name, r.items.map(i => i.name)]), [['Den', ['Den']], ['Entry', ['Front Door sensor']], ['Outside', ['Weather report']], ['Not in a room', ['Media Room sensor']]])
  assert.deepEqual(gear.map(g => [g.name, g.area, g.items.map(i => i.name)]), [['X1', 'Studio', ['Bed']], ['X1 Hotend Rack', 'Studio', ['Tool 2', 'Tool 10']], ['Plug', '', ['Plug']]])
  const show = (id, unit = '°F') => { const r = readTemp(states[id], unit); return r && showTemp(r) }
  assert.equal(show('sensor.door_temperature'), '60.1°F'); assert.equal(show('sensor.x1_bed_temperature'), '73.4°F'); assert.equal(show('weather.home'), '50°F'); assert.equal(show('climate.den'), '70°F')
  assert.equal(show('sensor.x1_bed_temperature', null), '23°C'); assert.equal(show('sensor.media_temperature'), null)
  assert.equal(showTemp(goalOf(states[gear[0].items[0].goal], '°F')), '140°F')
  assert.equal(goalOf(states['sensor.rack_tool_10_target_temperature'], '°F'), null)
})

test('humidity sits beside the temperature of the same sensor, or alone', () => {
  const t = (id, state, name, kind = 'temperature') => st(id, state, { friendly_name: name, unit_of_measurement: kind === 'humidity' ? '%' : '°F', device_class: kind })
  const states = map(t('sensor.bath_temperature', '70', 'Bath Temperature'), t('sensor.bath_humidity', '51.6', 'Bath Humidity', 'humidity'), t('sensor.attic_humidity', 'unavailable', 'Attic Humidity', 'humidity'),
    t('sensor.ams_temperature', '75', 'X1_AMS Temperature'), t('sensor.ams_humidity', '24', 'X1_AMS Humidity', 'humidity'), st('sensor.ams_humidity_index', '2', { friendly_name: 'X1_AMS Humidity index' }),
    t('sensor.box_zone_1_temperature', '74', 'Box Zone 1 temperature'), t('sensor.box_zone_1_humidity', '24', 'Box Zone 1 humidity', 'humidity'), t('sensor.box_zone_2_humidity', '20', 'Box Zone 2 humidity', 'humidity'), t('sensor.box_zone_2_temperature', '74', 'Box Zone 2 temperature'),
    t('sensor.hid_humidity', '1', 'Hid', 'humidity'), st('humidifier.den', 'on', { friendly_name: 'Mist', humidity: 50, current_humidity: 41 }), st('weather.home', 'sunny', { temperature: 60, temperature_unit: '°F', humidity: 44 }), st('climate.den', 'heat', { friendly_name: 'Den', current_temperature: 70, humidity: 45 }))
  const device = (id, name) => ({ id, name, area_id: null, name_by_user: null, manufacturer: 'Bambu Lab' })
  const reg = { areas: [{ area_id: 'bath', name: 'Bath' }], devices: [device('ams', 'X1_AMS'), device('box', 'Box')],
    entities: [ent('sensor.bath_temperature', null, { area_id: 'bath' }), ent('sensor.bath_humidity', null, { area_id: 'bath' }), ent('sensor.hid_humidity', null, { hidden_by: 'user' }),
      ...['ams_temperature', 'ams_humidity', 'ams_humidity_index'].map(n => ent('sensor.' + n, 'ams')), ...['1_temperature', '1_humidity', '2_temperature', '2_humidity'].map(n => ent('sensor.box_zone_' + n, 'box'))] }
  const { rooms, gear } = buildTemps(states, reg), list = gs => gs.map(g => [g.name, g.items.map(i => [i.name, i.humidity, i.damp])])
  assert.deepEqual(list(rooms), [['Bath', [['Bath', 'sensor.bath_humidity', false]]], ['Outside', [['Weather report', 'weather.home', false]]], ['Not in a room', [['Attic Humidity', null, true], ['Den', null, false], ['Mist humidity', null, true]]]])
  assert.deepEqual(list(gear), [['Box', [['Zone 1', 'sensor.box_zone_1_humidity', false], ['Zone 2', 'sensor.box_zone_2_humidity', false]]], ['X1 AMS', [['Temperature', 'sensor.ams_humidity', false]]]])
  assert.equal(showHumidity(readHumidity(states['sensor.bath_humidity'])), '52%'); assert.equal(readHumidity(states['weather.home']), 44)
  assert.equal(readHumidity(states['sensor.attic_humidity']), null); assert.equal(readHumidity(undefined), null)
})

test('the room list goes by floor, then by name, with rooms without a floor last', () => {
  const rooms = ['Studio', 'Roof', 'Kitchen', 'Upstairs Hall', 'den'].map(name => ({ id: name, name })), area = (area_id, floor_id = null) => ({ area_id, name: area_id, floor_id })
  const areas = [area('Studio', 'up'), area('Roof'), area('Kitchen', 'down'), area('Upstairs Hall'), area('den', 'down')], floors = [{ floor_id: 'up', name: '2nd Floor' }, { floor_id: 'down', name: '1st Floor' }]
  const names = list => list.map(f => [f.name, ...f.rooms.map(r => r.name)])
  assert.deepEqual(names(byFloor([{ id: '', name: 'Not in a room' }, ...rooms], { areas, floors })), [['1st Floor', 'den', 'Kitchen'], ['2nd Floor', 'Studio', 'Upstairs Hall'], ['Other', 'Roof', 'Not in a room']])
  assert.deepEqual(names(byFloor(rooms, { areas: areas.map(a => ({ ...a, floor_id: null })), floors: [] })), [['', 'den', 'Kitchen', 'Roof', 'Studio', 'Upstairs Hall']])
})

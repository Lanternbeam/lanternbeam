import test from 'node:test'
import assert from 'node:assert/strict'
import { changed, listCameras, mayShow, withoutHidden } from '../public/cameras.js'
import { buildRooms } from '../public/model.js'
import { camerasNow } from '../public/dashboard.js'

const st = (entity_id, state = 'idle') => ({ entity_id, state, attributes: { friendly_name: entity_id.split('.')[1] } })
const states = Object.fromEntries(['camera.porch', 'camera.den', 'camera.new', 'light.den'].map(id => [id, st(id)]))
const ent = (entity_id, area_id, device_id = null) => ({ entity_id, area_id, device_id, hidden_by: null, disabled_by: null, entity_category: null })
const reg = { areas: [{ area_id: 'den', name: 'Den' }, { area_id: 'porch', name: 'Porch' }], devices: [{ id: 'd1', area_id: 'den' }], entities: [ent('camera.porch', 'porch'), ent('camera.den', null, 'd1'), ent('light.den', 'den')] }

test('every camera shows until someone chooses, then only the chosen ones', () => {
  assert.equal(withoutHidden(states, reg, null)[0], states)
  const [s, r] = withoutHidden(states, reg, ['camera.den'])
  assert.deepEqual(Object.keys(s), ['camera.den', 'light.den']); assert.deepEqual(r.entities.map(e => e.entity_id), ['camera.den', 'light.den']); assert.equal(r.areas, reg.areas)
  assert.deepEqual(buildRooms(s, r).map(x => [x.name, x.cameras]), [['Den', ['camera.den']]])
  assert.ok(Object.keys(states).length === 4, 'the full list is left as it was')
})

test('no camera shows while the choice is not known', () => {
  for (const unknown of [undefined, false, 'all', {}]) { assert.equal(mayShow('camera.den', unknown), false); assert.deepEqual(Object.keys(withoutHidden(states, reg, unknown)[0]), ['light.den']) }
  assert.deepEqual(withoutHidden(states, null, []), [{ 'light.den': states['light.den'] }, null])
})

test('motion does not bring a hidden camera back', () => {
  const device = 'cam', r = { ...reg, entities: [ent('camera.porch', 'porch', device), ent('event.porch_motion', 'porch', device)] }, all = { ...states, 'event.porch_motion': { ...st('event.porch_motion'), attributes: { event_type: 'camera_motion' } } }
  const seen = new Map([['event.porch_motion', { at: Date.now(), what: 'Motion' }]])
  assert.equal(camerasNow(...withoutHidden(all, r, null), seen).length, 1); assert.equal(camerasNow(...withoutHidden(all, r, []), seen).length, 0)
})

test('changes start from what was shown, and keep cameras that are away for now', () => {
  const list = listCameras(states, reg)
  assert.deepEqual(list.map(c => [c.name, c.room]), [['den', 'Den'], ['new', ''], ['porch', 'Porch']])
  assert.deepEqual(changed(null, 'camera.den', false, list), ['camera.new', 'camera.porch'])
  assert.deepEqual(changed(['camera.gone'], 'camera.den', true, list), ['camera.den', 'camera.gone'])
  assert.deepEqual(changed(['camera.den'], 'camera.den', false, list), [], 'none at all is a choice too')
})

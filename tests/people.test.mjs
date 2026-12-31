import test from 'node:test'
import assert from 'node:assert/strict'
import { accessOf, asReadings, buildPeople, changeRequest, isRefusal } from '../public/people.js'
import { controlsFor } from '../public/model.js'

const user = (id, group_ids, more = {}) => ({ id, name: id, username: id, group_ids, is_owner: false, is_active: true, local_only: false, system_generated: false, credentials: [{ type: 'homeassistant' }], ...more })

test('people are listed with what Home Assistant lets them do', () => {
  const list = buildPeople([user('viewer', ['system-read-only']), user('both', ['system-read-only', 'system-users']), user('boss', ['system-admin']), user('me', ['system-admin'], { is_owner: true }), user('cloud', ['system-admin'], { system_generated: true }), user('new', [], { credentials: [], username: null })], { id: 'me' })
  assert.deepEqual(list.map(p => [p.id, p.access, p.fixed]), [['me', 'admin', true], ['boss', 'admin', false], ['both', 'full', false], ['new', 'none', false], ['viewer', 'view', false]])
  assert.deepEqual(list[3].notes, ['Has no login yet'])
  assert.equal(accessOf(user('x', [], { is_owner: true })), 'admin', 'an owner is always an administrator')
  assert.deepEqual(changeRequest(list[2], 'view'), { type: 'config/auth/update', user_id: 'both', group_ids: ['system-read-only'] })
})

test('only a refusal counts as view only', () => {
  assert.ok(isRefusal({ code: 'home_assistant_error', message: 'Unauthorized' })); assert.ok(isRefusal({ code: 'unauthorized', message: 'No' }))
  assert.ok(!isRefusal({ code: 'home_assistant_error', message: 'Device timed out' })); assert.ok(!isRefusal(undefined))
})

test('controls turn into plain values for someone who may only look', () => {
  const say = (entity_id, state, attributes = {}) => asReadings(controlsFor({ entity_id, state, attributes })).map(c => c.text)
  assert.deepEqual(say('light.a', 'on', { brightness: 128, supported_color_modes: ['brightness'] }), ['On', 'Brightness 50%'])
  assert.deepEqual(say('climate.a', 'heat_cool', { temperature: 70, min_temp: 50, max_temp: 90, supported_features: 1, hvac_modes: ['off', 'heat_cool'] }), ['Set to 70°', 'Heat cool'])
  assert.deepEqual(say('lock.a', 'locked'), [])
})

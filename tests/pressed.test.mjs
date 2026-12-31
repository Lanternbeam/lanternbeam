import test from 'node:test'
import assert from 'node:assert/strict'
import { AFTER, ahead, asksFor, carried, LONGEST, press, refused, settle } from '../public/pressed.js'
import { thingNow } from '../public/map.js'
import { controlsFor } from '../public/model.js'

const st = (id, state, attributes = {}) => ({ entity_id: id, state, attributes: { friendly_name: id, supported_color_modes: ['brightness'], ...attributes } })
const toggle = { kind: 'toggle', domain: 'switch' }

test('only a plain on or off is shown ahead', () => {
  assert.equal(asksFor(toggle, 'turn_on'), 'on'); assert.equal(asksFor({ domain: 'light' }, 'turn_off'), 'off')
  assert.equal(asksFor({ domain: 'light' }, 'turn_on', { brightness_pct: 40 }), null)
  assert.equal(asksFor({ kind: 'button', domain: 'lock' }, 'lock'), null); assert.equal(asksFor({ kind: 'button', domain: 'cover' }, 'close_cover'), null)
  assert.equal(asksFor({ domain: 'switch', confirm: 'Turn off power?' }, 'turn_off'), null, 'power that asks first says what it really is')
})

test('a press shows at once and waits until the device says the same', () => {
  const pressed = new Map(), states = { 'light.a': st('light.a', 'off'), 'light.b': st('light.b', 'off') }
  assert.equal(ahead(states, pressed), states)
  const made = press(pressed, 'light.a', 'on', states, 0), shown = ahead(states, pressed)
  assert.equal(shown['light.a'].state, 'on'); assert.equal(shown['light.b'], states['light.b']); assert.equal(states['light.a'].state, 'off')
  assert.equal(thingNow({ id: 'light.a', kind: 'light' }, shown).says, 'Turning on'); assert.equal(thingNow({ id: 'light.a', kind: 'light' }, shown).waiting, true)
  assert.deepEqual(controlsFor(shown['light.a']).map(c => c.kind), ['toggle'], 'the brightness is not known yet')
  carried(made, 1000); assert.deepEqual(settle(pressed, states, 5000), []); assert.equal(pressed.size, 1)
  assert.deepEqual(settle(pressed, { ...states, 'light.a': st('light.a', 'on', { brightness: 200 }) }, 9000), []); assert.equal(pressed.size, 0)
})

test('on and off again does not flicker when the first answer comes late', () => {
  const pressed = new Map(), states = { 'light.a': st('light.a', 'off') }
  press(pressed, 'light.a', 'on', states, 0); const second = press(pressed, 'light.a', 'off', states, 100)
  settle(pressed, states, 200); assert.equal(pressed.size, 1)
  const late = { 'light.a': st('light.a', 'on') }
  settle(pressed, late, 300); assert.equal(ahead(late, pressed)['light.a'].state, 'off')
  carried(second, 400); settle(pressed, states, 500); assert.equal(pressed.size, 0)
})

test('a device that never answers goes back to what it says, and is named', () => {
  const pressed = new Map(), states = { 'light.a': st('light.a', 'off') }
  const made = press(pressed, 'light.a', 'on', states, 0)
  assert.deepEqual(settle(pressed, states, LONGEST - 1), []); carried(made, 1000)
  assert.deepEqual(settle(pressed, states, 1000 + AFTER), ['light.a']); assert.equal(ahead(states, pressed), states)
})

test('a refusal ends only its own press, and a device that is gone is not waited for', () => {
  const pressed = new Map(), states = { 'light.a': st('light.a', 'off'), 'light.z': st('light.z', 'unavailable'), 'lock.l': st('lock.l', 'locked') }
  const first = press(pressed, ['light.a', 'light.z', 'light.none', 'lock.l'], 'on', states, 0)
  assert.deepEqual(first.map(o => o.id), ['light.a'])
  const second = press(pressed, 'light.a', 'off', states, 10); refused(pressed, first); assert.equal(pressed.size, 1); refused(pressed, second); assert.equal(pressed.size, 0)
  press(pressed, 'light.a', 'on', states, 0); settle(pressed, { 'light.a': st('light.a', 'unavailable') }, 5); assert.equal(pressed.size, 0)
})

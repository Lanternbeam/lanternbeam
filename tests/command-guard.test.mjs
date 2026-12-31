import test from 'node:test'
import assert from 'node:assert/strict'
import { check, guarded } from '../public/command/guard.js'

const home = { names: ['H2D', 'A1 mini', 'Workbench Printer', 'Cold box'], rooms: ['Workshop'] }
test('doors are never opened from here', () => { for (const t of ['Unlock the front door', 'please open the garage door', 'open the garage', 'can you unlock everything', 'disarm the alarm']) assert.ok(check(t, home)?.refuse, t) })
test('cutting power asks first', () => { for (const t of ['turn off the refrigerator', 'Turn the fridge off', 'switch off H2D power', 'turn off the h 2 d', 'turn off the A1 Mini', 'shut down the printers', 'turn off everything', 'stop the print', 'turn off all switches', 'turn off the workshop', 'turn off all the devices', 'toggle refrigerator power', 'turn off the cold box']) assert.ok(check(t, home)?.ask, t) })
test('everyday words go straight through', () => { for (const t of ['turn off the kitchen lights', 'turn off all the lights', 'turn off the workshop lights', 'which lights are on?', 'is the front door unlocked?', 'is the garage open?', 'what is the temperature in the office', 'is the refrigerator turned off?', 'turn on the porch light', 'set the lamp to 40 percent', 'which printers are printing', 'turn off the lamp']) assert.equal(check(t, home), null, t); assert.equal(check('turn off the workshop'), null) })
test('it learns the names of the equipment of this home', () => {
  const kit = { printers: [{ id: 'p', name: 'Benchy', model: 'A1' }], stations: [{ plug: { name: 'Left outlet' } }, { plug: null }], fridge: { device: 'f' } }
  assert.deepEqual(guarded(kit, [{ area_id: 'w', name: 'Workshop' }, { area_id: 'k', name: 'Kitchen' }, { area_id: 'x', name: 'Den' }], id => ({ p: 'w', f: 'k' })[id]), { names: ['Benchy', 'A1', 'Left outlet', 'refrigerator'], rooms: ['Workshop', 'Kitchen'] })
})

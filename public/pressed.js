// What was just pressed. Some lights and switches take up to a minute to tell Home Assistant that they changed, so the page shows what was asked for at once and marks it as waiting.
// Locks, doors and power plugs that ask first are never shown ahead: those say only what they really are. No network or page access, so it can be tested alone.
import { domainOf, isDown } from './model.js'

export const LONGEST = 120000, AFTER = 30000
const TO = { turn_on: 'on', turn_off: 'off' }
const FLIPS = ['light', 'switch', 'input_boolean', 'fan', 'humidifier', 'siren']

// Which state a press asks for, or null when it can't be shown ahead. More than on or off, such as a brightness, is left to the device.
export const asksFor = (control, service, data = {}) => TO[service] && (FLIPS.includes(control.domain) || control.domain === 'homeassistant') && !Object.keys(data).length && (control.domain === 'light' || control.domain === 'homeassistant' || control.kind === 'toggle' && !control.confirm) ? TO[service] : null

// Notes a press on one or more devices. Gives back what was noted, so that press can be ended without touching a newer one.
export function press(pressed, ids, to, states, now = Date.now()) {
  const made = []
  for (const id of [ids].flat()) if (FLIPS.includes(domainOf(id)) && !isDown(states[id]) && (pressed.has(id) || states[id].state !== to)) { const one = { id, to, seen: states[id], until: now + LONGEST, done: false }; pressed.set(id, one); made.push(one) }
  return made
}
// Home Assistant has carried the press out, or refused it.
export function carried(made, now = Date.now()) { for (const one of made) { one.done = true; one.until = Math.min(one.until, now + AFTER) } }
export function refused(pressed, made) { for (const one of made) if (pressed.get(one.id) === one) pressed.delete(one.id) }

// Ends the waiting of devices that answered. Gives back those that never did.
export function settle(pressed, states, now = Date.now()) {
  const never = []
  for (const [id, one] of pressed) {
    const s = states[id]
    // A quick on and off again first reports the on, so only news that fits the last press counts.
    if (isDown(s) || s.state === one.to && (one.done || s !== one.seen)) pressed.delete(id)
    else if (now >= one.until) { pressed.delete(id); never.push(id) }
  }
  return never
}

export function ahead(states, pressed) {
  if (!pressed.size) return states
  const out = { ...states }
  for (const [id, one] of pressed) if (out[id]) out[id] = { ...out[id], state: one.to, waiting: true }
  return out
}

// Looks at a command before it goes to Home Assistant. A command is easily misunderstood, so what could spoil food, end a print or open the house never runs by itself.
// This is a second safety net. What the assistant can reach at all is chosen in Home Assistant, under Settings, Voice assistants, Expose. No page access, so it can be tested alone.
const OPENS = /\b(unlock|disarm)\b|\bopen\b.*\b(garage|gate|doors?|locks?|valves?)\b/i
const ASKING = /^\s*(is|are|was|were|did|when|who|which|what|how (many|long))\b/i
const CUTS = /\b(turn(ed|ing)?|switch(ed|ing)?|shut(ting)?|power(ed|ing)?|cut|kill|stop|cancel|abort|pause|toggle|disable|unplug|restart|reset)\b/i
const GUARDED = /\b(fridge|refrigerator|freezer|printers?|prints?|printing|bambu|plugs?|outlets?|adapters?|power|automations?|alarm|everything|every (switch|device)|all (the |of the |my )?(switch(es)?|devices?|power|plugs?|outlets?))\b/i

const plain = v => String(v).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const LIGHTS = /\b(lights?|lamps?)\b/i

// null: fine. { refuse }: not from here. { ask }: only after a yes on screen.
// `names` are what this home calls the equipment that must not lose power, and `rooms` the rooms it is in: "turn off the workshop" would reach a printer there, "turn off the workshop lights" would not.
export function check(command, { names = [], rooms = [] } = {}) {
  if (OPENS.test(command) && !ASKING.test(command)) return { refuse: 'I don’t unlock or open doors. Use the lock itself or the Home Assistant app.' }
  const said = plain(command), has = list => list.some(n => plain(n).length > 1 && said.includes(plain(n)))
  const risky = GUARDED.test(command) || has(names) || has(rooms) && !LIGHTS.test(command)
  return CUTS.test(command) && risky && !ASKING.test(command) ? { ask: `Send “${command}” to Home Assistant? It could cut power to equipment.` } : null
}
// What check() has to know about this home.
export function guarded(kit, areas, areaOf) {
  const plugs = [...kit.stations.map(s => s.plug), ...kit.fridge ? [{ name: 'refrigerator' }] : []].filter(Boolean), at = new Set([...kit.printers.map(p => areaOf(p.id)), kit.fridge && areaOf(kit.fridge.device)])
  return { names: [...kit.printers.flatMap(p => [p.name, p.model]), ...plugs.map(p => p.name)].filter(Boolean), rooms: areas.filter(a => at.has(a.area_id)).map(a => a.name) }
}

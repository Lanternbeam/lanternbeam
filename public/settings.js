// What an administrator can set for this page, and the equipment that has a tab of its own. The Worker checks and keeps the choices. No network or page access, so it can be tested alone.
import { buildBeds } from './bed.js'
import { buildFridge } from './fridge.js'
import { buildPrinters } from './model.js'
import { buildStations, listPlugs } from './power.js'
import { buildSolar } from './solar.js'

// plugs: printer to switch, '' for none. A printer that isn't listed is matched by name. fridge: a switch, '' to match by name. right: bed to the sleeper on its right side. walk: how many seconds footprints stay on the map after motion. doors: door sensor to the room its footprints are in, '' for none. One that isn't listed has them in its own room. maps: which maps the Map tab shows, see maps.js. widgets: the ones an administrator shared with everyone, see ownwidgets.js.
export const DEFAULTS = { name: '', links: [], off: [], plugs: {}, fridge: '', right: {}, walk: 30, doors: {}, maps: 'both', widgets: [] }
// start: what the custom folder begins with, until something is saved in the Settings tab.
export const withDefaults = (kept, start) => ({ ...DEFAULTS, ...start || {}, ...kept || {} })
export const MOST_LINKS = 5
// The release this copy runs. The dashboard and Settings show it in every look.
export const VERSION = '1.9.0'

const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`
export const INTEGRATIONS = [
  { id: 'bambu', name: 'Bambu Lab printers', tab: 'printers', count: x => many(x.printers.length, 'printer'),
    how: 'Add the Bambu Lab integration to Home Assistant. It is made by volunteers and comes from HACS, the community store.', guide: 'https://github.com/greghesp/ha-bambulab' },
  { id: 'sleep', name: 'Sleep Number bed', tab: 'bed', count: x => many(x.beds.length, 'bed'),
    how: 'In Home Assistant, open Settings, Devices & services, add the SleepIQ integration and sign in with your Sleep Number account.', guide: 'https://www.home-assistant.io/integrations/sleepiq/' },
  { id: 'solar', name: 'Enphase solar', tab: 'solar', count: x => many(x.solar.inverters.length, 'inverter'),
    how: 'In Home Assistant, open Settings, Devices & services and add the Enphase Envoy integration.', guide: 'https://www.home-assistant.io/integrations/enphase_envoy/' },
  { id: 'fridge', name: 'Refrigerator power', tab: null, count: x => x.fridge.name === 'Refrigerator' ? 'Smart plug found' : `Smart plug found, with ${x.fridge.name}`,
    how: 'Use a smart plug that measures power and is rated for a refrigerator. Give it a name with “refrigerator” in it in Home Assistant, or pick it here.', guide: null },
]

// The equipment on this page. What is turned off is left out, and then counts as an ordinary device.
export function equipment(states, reg, settings) {
  const on = id => !settings.off.includes(id), all = everything(states, reg, settings)
  return { printers: on('bambu') ? all.printers : [], stations: on('bambu') ? all.stations : [], beds: on('sleep') ? all.beds : [], solar: on('solar') ? all.solar : null, fridge: on('fridge') ? all.fridge : null }
}
export function everything(states, reg, settings) {
  const printers = buildPrinters(states, reg)
  return { printers, stations: buildStations(states, reg, printers, settings.plugs), beds: buildBeds(states, reg, settings.right), solar: buildSolar(states, reg), fridge: buildFridge(states, reg, settings.fridge), plugs: listPlugs(states, reg) }
}
export const found = (id, x) => ({ bambu: x.printers?.length > 0, sleep: x.beds?.length > 0, solar: !!x.solar, fridge: !!x.fridge })[id]
export const tabHere = (tab, x) => { const one = INTEGRATIONS.find(i => i.tab === tab); return !one || found(one.id, x) }

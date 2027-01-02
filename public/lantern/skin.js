// What makes the shared page Lanternbeam itself, the look everyone starts with: its names, its pictures and the lighthouse. The rest is in /command/, so all looks can do the same things.
// controls.js and ui.js wait for this file, so it can't import them.
import { ICONS } from '/command/icons.js'
import { MORE_ICONS } from '/galaxy/icons.js'
import { drawWaveFor } from '/galaxy/view.js'
import { drawCore } from '/lantern/view.js'
import { address, wants } from '/look.js'
import { grounds, scene } from '/wizard/scene.js'

// This is the address everyone knows, so it takes people to the look they chose before anything is drawn.
const other = wants(localStorage)
if (other) { location.replace(address(other) + location.hash); await new Promise(() => {}) }

Object.assign(ICONS, { bed: MORE_ICONS['bed-double'], own: [['path', { d: 'm12 3 2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z' }]], lighthouse: [['path', { d: 'm9.500 9-2 12h9l-2-12' }], ['path', { d: 'M8 9h8' }], ['path', { d: 'M9.500 9V5.500L12 3l2.500 2.500V9' }], ['path', { d: 'M5 21h14' }], ['path', { d: 'M8.600 14.500h6.800' }], ['path', { d: 'M6 6.500 3 5.500M18 6.500l3-1' }]] })
const FOLDER = '/lantern/art/', THINGS = ['doorlock', 'camera', 'printer']
export default {
  id: 'original', plan: true, extras: true, own: true, titles: {}, drawCore, drawWave: canvas => drawWaveFor('accord', canvas), calm: 'Keeps the beam still. Saves battery on a tablet.',
  // Pages that had another name here before 1.8.0.
  was: { rooms: 'devices' },
  tabs: [['dash', 'Home', 'lighthouse'], ['map', 'Map', 'map'], ['calendar', 'Calendar', 'calendar'], ['security', 'Security', 'shield-check'], ['lights', 'Lights', 'lightbulb'], ['devices', 'Devices', 'layers'], ['solar', 'Solar', 'solar-panel'], ['printers', 'Bambu', 'printer'], ['bed', 'Sleep', 'bed'], ['temps', 'Temperature', 'thermometer'], ['people', 'People', 'users'], ['insights', 'Insights', 'chart-column'], ['settings', 'Settings', 'settings']],
  art(name, alt = '') {
    if (name === 'house') return grounds(alt, scene('cottage', [.5, .1], { folder: FOLDER, apart: true }))
    return THINGS.includes(name) ? Object.assign(document.createElement('img'), { className: `art ${name}`, src: `${FOLDER}${name}.webp`, alt, draggable: false, decoding: 'async' }) : null
  },
}

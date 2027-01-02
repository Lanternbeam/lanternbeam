// What makes the shared page JARVIS. Wizard and Galaxy have the same in /wizard/skin.js and /galaxy/skin.js.
import { drawCore, drawWave } from '/command/core.js'
export default {
  id: 'command', drawCore, drawWave, titles: {},
  tabs: [['dash', 'Home', 'house'], ['map', 'Map', 'map'], ['calendar', 'Calendar', 'calendar'], ['security', 'Security', 'shield-check'], ['lights', 'Lights', 'lightbulb'], ['devices', 'Devices', 'layers'], ['solar', 'Solar', 'solar-panel'], ['printers', 'Bambu', 'printer'], ['people', 'People', 'users'], ['insights', 'Insights', 'chart-column'], ['settings', 'Settings', 'settings']],
}

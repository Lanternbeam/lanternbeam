// What Wizard changes about the page that it shares with JARVIS: names, drawings, colors and the creatures. The rest is in /command/, so both can do the same things.
import { ICONS } from '/command/icons.js'
import { MORE_ICONS } from '/wizard/icons.js'
import { drawing } from '/wizard/art.js'
import { drawCore, drawWave } from '/wizard/castle.js'
import { magic } from '/wizard/creatures.js'
Object.assign(ICONS, MORE_ICONS)

export const COLORS = [['midnight', 'Midnight'], ['ruby', 'Ruby'], ['emerald', 'Emerald'], ['sapphire', 'Sapphire'], ['amber', 'Amber']]
const wear = color => { document.documentElement.dataset.color = COLORS.some(([id]) => id === color) ? color : COLORS[0][0] }
let creatures = null, turned = 0

export default {
  id: 'wizard', brand: 'The Castle', heading: 'Merlin', map: 'Enchanted Map', plan: true, extras: true,
  // Page, name, icon, and what it is in plain words.
  tabs: [['dash', 'Great Hall', 'castle', 'Home'], ['map', 'Enchanted Map', 'footprints', 'Map'], ['calendar', 'Almanac', 'calendar', 'Calendar'], ['security', 'Watchtower', 'shield', 'Security'], ['devices', 'Spells', 'wand-sparkles', 'Devices'], ['solar', 'Sunstone', 'sun', 'Solar'], ['printers', 'Alchemy', 'flask-conical', 'Bambu'], ['bed', 'Bedchamber', 'moon-star', 'Sleep'], ['temps', 'Hearths', 'flame', 'Temperature'], ['people', 'The Circle', 'graduation-cap', 'People'], ['insights', 'Crystal Ball', 'telescope', 'Insights'], ['settings', 'Spellbook', 'scroll-text', 'Settings']],
  // Titles, by what the shared pages call themselves. The plain name stays beside each.
  titles: { Lights: 'Candlelight', Calendar: 'Almanac', Security: 'Watchtower', Devices: 'Spells', Solar: 'Sunstone', 'Bambu Lab': 'Alchemy', People: 'The Circle', Insights: 'Crystal Ball', Settings: 'Spellbook', Automations: 'Hourglass', Integrations: 'Portals', 'Sleep Number': 'Bedchamber', Temperature: 'Hearths',
    'Home & Security': 'Castle Grounds', Weather: 'The Sky', Climate: 'Hearths', 'Power at the plugs': 'Lightning Jars', 'Energy & Solar': 'Sunstone', Motion: 'Footsteps', 'Quick access': 'Secret Doors' },
  art: drawing, drawCore, drawWave,
  begin({ choices }) { wear(choices.color); creatures = magic({ on: () => choices.creatures !== false, calm: () => choices.calm }) },
  at: (page, room) => { const { dataset, classList } = document.documentElement; if (dataset.page !== page) { dataset.page = page; classList.add('turn'); clearTimeout(turned); turned = setTimeout(() => classList.remove('turn'), 900) } creatures?.at(page, room) }, changed: () => creatures?.changed(), wear, colors: COLORS,
}

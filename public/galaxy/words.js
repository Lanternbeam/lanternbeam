// What the two sides call things. No page access, so it can be tested alone. The plain name always stands beside ours. The sides are called Rebels and Empire; in the code and in saved choices they are `accord` and `bastion`. The other names are this project's own.
const PLAIN = { dash: 'Home', map: 'Map', calendar: 'Calendar', security: 'Security', lights: 'Lights', devices: 'Devices', solar: 'Solar', printers: 'Bambu', bed: 'Sleep', temps: 'Temperature', people: 'People', insights: 'Insights', settings: 'Settings' }
const tabsOf = list => list.map(([page, name, icon]) => [page, name, icon, PLAIN[page]])
export const SIDES = {
  accord: {
    name: 'Rebels', color: '#f0efea', heading: 'Beacon', map: 'Star Chart',
    motto: 'A hidden base among giant trees. Worn paint, warm lamps, and robots that never give up.',
    tabs: tabsOf([['dash', 'Hidden Base', 'trees'], ['map', 'Star Chart', 'orbit'], ['calendar', 'Star Log', 'calendar-range'], ['security', 'Base Watch', 'shield-half'], ['lights', 'Glow Lamps', 'lamp-ceiling'], ['devices', 'Robot Bay', 'bot'], ['solar', 'Solar Sails', 'sunrise'], ['printers', 'The Forge', 'flame'], ['bed', 'Sleep Pods', 'bed-double'], ['temps', 'Ice Moon', 'thermometer-snowflake'], ['people', 'The Council', 'scale'], ['insights', 'The Archives', 'library'], ['settings', 'The Assembly', 'gavel']]),
    titles: { Lights: 'Glow Lamps', Calendar: 'Star Log', '3D Map': 'Light Table', Security: 'Base Watch', Devices: 'Robot Bay', Solar: 'Solar Sails', 'Bambu Lab': 'The Forge', People: 'The Council', Insights: 'The Archives', Settings: 'The Assembly', Automations: 'Helper Robots', Integrations: 'Trade Routes', 'Sleep Number': 'Sleep Pods', Temperature: 'Ice Moon',
      'Home & Security': 'Home World', Weather: 'Atmosphere', Climate: 'Life Support', 'Power at the plugs': 'Power Cells', 'Energy & Solar': 'Solar Sails', Motion: 'Scouts', Themes: 'Other Worlds', 'Quick access': 'Star Lanes', Today: 'This Rotation', Clock: 'Base Time', Forecast: 'Flight Weather', 'Lights by room': 'Lamp Posts', 'Room temperatures': 'Shelters', Scenes: 'Signals', 'Cameras with motion': 'Lookouts', 'To-do lists': 'Supply Run', 'Last night’s sleep': 'Rest Report' },
  },
  bastion: {
    name: 'Empire', color: '#0b0c0e', heading: 'Fleet Command', map: 'Tactical Map',
    motto: 'A city of black steel and red light. Walkers, soldiers and a fleet that waits for orders.',
    tabs: tabsOf([['dash', 'The Tower', 'crown'], ['map', 'Tactical Map', 'radar'], ['calendar', 'Battle Plans', 'calendar-clock'], ['security', 'The Garrison', 'crosshair'], ['lights', 'Searchlights', 'spotlight'], ['devices', 'Magnet Beam', 'magnet'], ['solar', 'Reactor Core', 'sun-dim'], ['printers', 'Shipyards', 'factory'], ['bed', 'Cryo Vault', 'snowflake'], ['temps', 'Magma Vents', 'flame'], ['people', 'The Officers', 'medal'], ['insights', 'Sealed Files', 'file-lock'], ['settings', 'High Command', 'hexagon']]),
    titles: { Lights: 'Searchlights', Calendar: 'Battle Plans', '3D Map': 'War Table', Security: 'The Garrison', Devices: 'Magnet Beam', Solar: 'Reactor Core', 'Bambu Lab': 'Shipyards', People: 'The Officers', Insights: 'Sealed Files', Settings: 'High Command', Automations: 'Standing Orders', Integrations: 'Far Colonies', 'Sleep Number': 'Cryo Vault', Temperature: 'Magma Vents',
      'Home & Security': 'The Outpost', Weather: 'Orbital Scan', Climate: 'Air Control', 'Power at the plugs': 'Power Grid', 'Energy & Solar': 'Reactor Core', Themes: 'Conquests', Motion: 'Patrols', 'Quick access': 'Jump Drive', Today: 'Today’s Orders', Clock: 'Fleet Time', Forecast: 'Landing Conditions', 'Lights by room': 'Deck Lights', 'Room temperatures': 'Deck Heat', Scenes: 'Protocols', 'Cameras with motion': 'Probes', 'To-do lists': 'Open Orders', 'Last night’s sleep': 'Cryo Report' },
  },
}
export const sideOf = v => Object.hasOwn(SIDES, v) ? v : 'accord'

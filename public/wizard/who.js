// Which creature belongs to a page or a room. No page access, so it can be tested alone.
const PAGES = { dash: ['owl', 'cat'], map: ['cat', 'hippogriff'], security: ['dog'], devices: ['mole'], lights: ['pixie'], solar: ['phoenix'], printers: ['dragon'], people: ['cat'], insights: ['spider'], calendar: ['owl'], settings: ['owl'], bed: ['cat'], temps: ['salamander'], automations: ['mole'], integrations: ['salamander'] }
// A room's name decides, first match first.
const ROOMS = [[/kitchen|pantry|dining|nook|breakfast/i, 'cat'], [/bath|powder|shower|pool|toilet/i, 'toad'], [/closet|attic|storage|basement|cellar|under/i, 'spider'], [/porch|yard|garden|patio|deck|outside|drive/i, 'hippogriff'], [/studio|workshop|print|work ?room|garage/i, 'dragon'], [/office|study|library|den\b/i, 'owl'], [/entry|entrance|hall|foyer|stair|landing/i, 'dog'], [/bed|nursery|guest|master|’s room|'s room/i, 'cat'], [/living|family|media|theater|game|play|great/i, 'mole']]
export const forRoom = name => ROOMS.find(([is]) => is.test(name || ''))?.[1] || null
// These turn up everywhere. The creature of the page or room comes first and more often.
const ANYWHERE = ['cat', 'owl', 'pixie']
export function whoComes(page, room, nth, luck = Math.random()) { const own = forRoom(room), list = own ? [own] : PAGES[page] || ANYWHERE; return nth === 0 || luck < .6 ? list[nth % list.length] : ANYWHERE[nth % ANYWHERE.length] }

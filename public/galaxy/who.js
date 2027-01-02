// The ships and robots, how each moves, and which one belongs to which page or room. No page access, so it can be tested alone.
// The pictures are in /galaxy/art: one sheet for each, four poses to a row. They were made with an image generator.
const even = (ms, poses = 16) => Array.from({ length: poses }, (_, i) => [i, ms])
// A ship is solid: only the light of its engines changes, and it keeps to a straight line. `sway` is how far something bobs, in parts of the screen, `tilt` how far it leans, in degrees.
const glow = ms => [[0, ms], [1, ms], [2, ms], [3, ms], [1, ms], [2, ms]], SHIP = { way: 'flies', poses: 4, sway: 0, tilt: 0 }, HOVERS = { way: 'flies', poses: 4, sway: .012, tilt: 0 }
// The robot on wheels glides, and turns its dome to you now and then. The soldier looks one way, waits, looks the other way, and tilts the head.
const turns = (list, ms) => list.map(i => [i, ms]), DOME = [[0, 3200], ...turns([1, 2, 3, 4, 5, 6], 65), [7, 1100], ...turns([6, 5, 4, 3, 2, 1], 65)], LOOKS = [[0, 1200], ...turns([1, 2, 3], 55), [4, 700], ...turns([5, 6, 7], 55), [8, 1300], ...turns([9, 10, 11], 55), [4, 500], ...turns([12, 13, 14], 60), [15, 1000], ...turns([14, 13, 12], 60), [4, 500], ...turns([3, 2, 1], 55)]
// The same words as in /wizard/beasts.js. pace is in pixels in a millisecond: a walker's comes from the length of its step, so that its feet don't slide.
export const CREWS = {
  accord: {
    starfighter: { ...SHIP, wide: 300, tall: 189, reel: glow(90), pace: .34 },
    transport: { ...SHIP, wide: 440, tall: 121, reel: glow(150), pace: .1 },
    helper: { ...HOVERS, wide: 180, tall: 152, reel: glow(260), pace: .11 },
    roller: { way: 'walks', wide: 170, tall: 206, poses: 8, reel: DOME, pace: .1, stand: 0 },
    golden: { way: 'peeks', wide: 210, tall: 202, poses: 16, reel: even(130) },
  },
  bastion: {
    interceptor: { ...SHIP, wide: 290, tall: 271, reel: glow(80), pace: .38 },
    warship: { ...SHIP, wide: 560, tall: 193, reel: glow(170), pace: .085 },
    probe: { ...HOVERS, wide: 230, tall: 174, reel: glow(300), pace: .1 },
    walker: { way: 'walks', wide: 400, tall: 286, poses: 24, reel: even(75, 24), pace: .0786, stand: 0 },
    soldier: { way: 'peeks', wide: 210, tall: 201, poses: 16, reel: LOOKS },
  },
}
// A browser keeps a picture for a day, so a changed one needs a new address.
export const EDITION = 3
const PAGES = {
  accord: { dash: ['starfighter', 'roller', 'helper'], map: ['transport'], map3d: ['helper'], calendar: ['golden'], security: ['golden'], devices: ['roller'], lights: ['helper'], solar: ['starfighter'], printers: ['roller'], bed: ['helper'], temps: ['helper'], people: ['golden'], insights: ['golden'], settings: ['transport'], automations: ['roller'], integrations: ['transport'] },
  bastion: { dash: ['interceptor', 'walker', 'probe'], map: ['warship'], map3d: ['probe'], calendar: ['probe'], security: ['soldier'], devices: ['walker'], lights: ['probe'], solar: ['interceptor'], printers: ['walker'], bed: ['probe'], temps: ['soldier'], people: ['soldier'], insights: ['probe'], settings: ['warship'], automations: ['walker'], integrations: ['warship'] },
}
// Walkers patrol outside and in the garage, something looks around the corner where people come in, and the rest is watched from the air.
const ROOMS = [[/garage|drive|yard|garden|patio|porch|outside|deck/i, 'walks'], [/entry|entrance|hall|foyer|rotunda|stair|landing|closet|basement/i, 'peeks'], [/studio|workshop|print|kitchen|pantry|laundry|utility/i, 'walks']]
export function whoComes(side, page, room, nth, luck = Math.random()) {
  const crew = Object.keys(CREWS[side]), way = ROOMS.find(([is]) => is.test(room || ''))?.[1], own = way ? crew.filter(c => CREWS[side][c].way === way) : PAGES[side][page] || crew.slice(0, 1)
  return nth === 0 || luck < .55 ? own[nth % own.length] : crew[Math.floor((luck - .55) / .45 * crew.length) % crew.length]
}

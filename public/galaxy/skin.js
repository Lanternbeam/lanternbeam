// What Galaxy changes about the page that it shares with JARVIS and Wizard: names, lettering, colors, pictures and the crew of each side. The rest is in /command/, so all can do the same things.
// A side changes the names of all tabs, so the page is opened again when it changes. The jump past the stars covers that.
// controls.js and ui.js wait for this file, so it can't import them.
import { ICONS } from '/command/icons.js'
import { MORE_ICONS } from '/galaxy/icons.js'
import { drawing } from '/galaxy/art.js'
import { chooseSide, jump } from '/galaxy/sides.js'
import { drawCoreFor, drawWaveFor } from '/galaxy/view.js'
import { CREWS, EDITION, whoComes } from '/galaxy/who.js'
import { SIDES, sideOf } from '/galaxy/words.js'
import { magic } from '/wizard/creatures.js'
Object.assign(ICONS, MORE_ICONS)

const side = sideOf(document.documentElement.dataset.side), mine = SIDES[side], LIST = Object.entries(SIDES).map(([id, s]) => [id, s.name])
document.querySelector('meta[name=theme-color]').content = mine.color
let crew = null, turned = 0, keep = () => {}, still = () => false
const wear = to => { if (to !== side) jump(to, still()) }

export default {
  id: 'galaxy', brand: mine.name, heading: mine.heading, map: mine.map, tabs: mine.tabs, titles: mine.titles, extras: true,
  art: (name, alt) => drawing(side, name, alt), drawCore: canvas => drawCoreFor(side, canvas), drawWave: canvas => drawWaveFor(side, canvas),
  begin({ choices, choose }) {
    keep = to => choose('side', to); still = () => choices.calm
    crew = magic({ on: () => choices.creatures !== false, calm: () => choices.calm, cast: { folder: '/galaxy/art/', edition: EDITION, all: CREWS[side], who: (page, room, nth) => whoComes(side, page, room, nth), jumps: true } })
    // The first time, and until someone has chosen, the two sides are shown.
    if (!Object.hasOwn(SIDES, choices.side)) chooseSide(SIDES, side).then(to => { keep(to); wear(to); crew.changed() })
  },
  signInMore: picks => picks('Side', LIST, side, to => { keep(to); wear(to) }),
  at: (page, room) => { const { dataset, classList } = document.documentElement; if (dataset.page !== page) { dataset.page = page; classList.add('turn'); clearTimeout(turned); turned = setTimeout(() => classList.remove('turn'), 900) } crew?.at(page, room) }, changed: () => crew?.changed(),
  outfit: { title: 'Side and motion', key: 'side', label: 'Side', list: LIST, wear, extra: ['Ships and robots', 'They fly and walk over the pages. They never press anything. Press a flying one and it jumps away.'], calm: 'Keeps the view still and the ships away. Saves battery on a tablet.' },
}

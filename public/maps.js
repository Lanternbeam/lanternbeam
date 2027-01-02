// Which maps the Map tab shows: the floor plan, the 3D map, or both with a switch. An administrator chooses in Settings. No page access, so it can be tested alone.
// The two are pages of their own, `map` and `map3d`, under one tab.
export const MAPS = [['both', 'Both'], ['flat', 'Floor plan'], ['3d', '3D map']]
export const isMap = page => page === 'map' || page === 'map3d'
export const allows = (choice, page) => choice === '3d' ? page === 'map3d' : choice === 'flat' ? page === 'map' : isMap(page)
// The maps someone can open. `there` says which exist, such as { map: true, map3d: false }. Administrators also get one that isn't there yet, because they add it on its page.
export const mapsHere = (choice, there, admin) => ['map', 'map3d'].filter(p => allows(choice, p) && (admin || there[p]))
// The one to open: the last one used, or else the first that exists.
export const mapToOpen = (here, there, last) => here.includes(last) ? last : here.find(p => there[p]) || here[0] || null

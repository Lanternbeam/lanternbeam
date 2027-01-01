// The pictures on the dashboard: machines in the colors of each side, and the home, whose windows light with the lights at home. They take the place of the pictures in /command/art.
import { grounds, scene } from '/wizard/scene.js'
import { EDITION } from '/galaxy/who.js'
export const FOLDER = '/galaxy/art/', HOMES = { accord: ['ice', 780], bastion: ['residence', 762] }
const THINGS = ['doorlock', 'camera', 'printer']
export function drawing(side, name, alt = '') {
  if (name === 'house') { const [home, lake] = HOMES[side]; return grounds(alt, scene(home, [.5, .6], { folder: FOLDER, lake })) }
  if (!THINGS.includes(name)) return null
  return Object.assign(document.createElement('img'), { className: `art ${name}`, src: `${FOLDER}${side}-${name}.webp?${EDITION}`, alt, draggable: false, decoding: 'async' })
}

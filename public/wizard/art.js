// The pictures on the dashboard: old things, and the house in the castle grounds, whose windows light with the lights at home. They take the place of the pictures in /command/art.
import { grounds } from '/wizard/scene.js'
// What is shown for each of them.
const THINGS = { doorlock: 'doorlock', camera: 'orb', printer: 'printer' }
export function drawing(name, alt = '') {
  if (name === 'house') return grounds(alt)
  return THINGS[name] ? Object.assign(document.createElement('img'), { className: `art ${name}`, src: `/wizard/art/${THINGS[name]}.webp`, alt, draggable: false, decoding: 'async' }) : null
}

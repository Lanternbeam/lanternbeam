// Turns a floor of the map into a space station: where its hull, solar wings, orbits and stars go. The hull goes around the whole floor picture. The rooms are the outlines drawn in Original's Map tab. No page access, so it can be tested alone.
import { boxOf } from '../map.js'

export const HIGH = 1000
// Everything is in units of a plan that is 1000 high. `wings` are there only for a home that has solar panels. `drawn` is the part of the picture that has a drawing. Without a picture, the hull follows the rooms.
export function stationOf(floor, solar = false, drawn = null) {
  const wide = HIGH * floor.ratio, own = floor.rooms.flatMap(r => r.parts), parts = own.length || drawn ? own : [[.03, .03, .94, .94]], around = drawn ? [boxOf([...own, drawn])] : parts
  const size = ([x, y, w, h]) => [x * wide, y * HIGH, w * wide, h * HIGH].map(v => Math.round(v * 10) / 10), [x, y, w, h] = size(boxOf(around)), middle = [x + w / 2, y + h / 2], reach = Math.hypot(w, h) / 2
  const wings = [], truss = []
  if (solar) {
    const tall = Math.min(230, Math.max(110, h * .28)), slim = tall * .36, gap = slim * .2
    for (const side of [-1, 1]) {
      const from = side < 0 ? x - 60 : x + w + 60, far = from + side * (30 + 4 * (slim + gap)); truss.push([from, middle[1], far])
      for (let i = 0; i < 4; i++) for (const up of [-1, 1]) { const near = from + side * (30 + i * (slim + gap)); wings.push([side < 0 ? near - slim : near, up < 0 ? middle[1] - 20 - tall : middle[1] + 20, slim, tall]) }
    }
  }
  // Always the same stars, spread without a pattern the eye would catch.
  const stars = Array.from({ length: 70 }, (_, i) => [middle[0] + ((i * .754877) % 1 - .5) * 2600, middle[1] + ((i * .56984) % 1 - .5) * 1700, .8 + (i * 7 % 5) * .35])
  return { wide, high: HIGH, hull: around.map(size), rooms: parts.map(size), middle, orbits: [1.25, 1.6, 2, 2.5].map(k => reach * k), wings, truss, stars }
}

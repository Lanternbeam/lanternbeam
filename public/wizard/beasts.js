// What each creature looks like and how it moves. No page access, so it can be tested alone.
// The pictures are in /wizard/art: one sheet for each creature, four poses to a row, in the order of the movement.
const even = (count, ms) => Array.from({ length: count }, (_, i) => [i, ms]), run = (from, to, ms) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => [from + Math.sign(to - from) * i, ms])
const wave = [...run(8, 15, 38), ...run(14, 9, 38)]
// way: how it comes. wide and tall: its size on a desktop, in pixels. poses: how many the sheet has. reel: which pose shows, and for how long.
// pace: pixels in a millisecond, so that feet don't slide. stand: the pose in which a walker looks around.
export const CREATURES = {
  elf: { way: 'peeks', wide: 196, tall: 153, poses: 16, reel: [[0, 1900], ...run(1, 3, 60), [4, 500], ...run(5, 7, 45), ...wave, ...wave, ...wave, ...run(8, 5, 45), [4, 2600]] },
  dog: { way: 'peeks', wide: 264, tall: 173, poses: 16, reel: [[0, 900], ...run(1, 3, 70), [4, 700], ...run(5, 7, 60), [8, 560], ...run(9, 11, 60), [12, 620], ...run(13, 15, 70)] },
  calf: { way: 'peeks', wide: 190, tall: 210, poses: 16, reel: [[0, 900], ...run(1, 3, 50), [4, 900], ...run(5, 7, 40), [8, 150], ...run(9, 11, 40), [12, 1000], ...run(13, 15, 60)] },
  owl: { way: 'flies', wide: 250, tall: 229, poses: 20, reel: even(20, 42), pace: .19 },
  phoenix: { way: 'flies', wide: 310, tall: 244, poses: 20, reel: even(20, 50), pace: .18 },
  dragon: { way: 'flies', wide: 430, tall: 393, poses: 20, reel: even(20, 62), pace: .2 },
  hippogriff: { way: 'flies', wide: 390, tall: 301, poses: 20, reel: even(20, 56), pace: .19 },
  pixie: { way: 'flies', wide: 170, tall: 178, poses: 16, reel: even(16, 16), pace: .3 },
  cat: { way: 'walks', wide: 240, tall: 156, poses: 20, reel: even(20, 38), pace: 0.13, stand: 18 },
  mole: { way: 'walks', wide: 210, tall: 91, poses: 20, reel: even(20, 23), pace: 0.116, stand: 1 },
  salamander: { way: 'walks', wide: 260, tall: 87, poses: 20, reel: even(20, 44), pace: 0.086, stand: 1 },
  book: { way: 'walks', wide: 150, tall: 156, poses: 16, reel: [[0, 260], ...run(1, 7, 36), [8, 200], ...run(9, 15, 36)], pace: .08, stand: 0 },
  spider: { way: 'drops', wide: 130, tall: 204, poses: 16, reel: even(16, 80) },
  // It sits, leaps in poses 5 to 11 and lands. `leap` says which poses carry it on, `far` how far.
  toad: { way: 'hops', wide: 180, tall: 107, poses: 16, reel: [[0, 900], ...run(1, 4, 50), ...run(5, 11, 52), ...run(12, 15, 60)], leap: [5, 11], far: 230 },
}
// The golden ball with wings, which only flies in the Great Hall.
export const BALL = { wide: 150, tall: 103, poses: 20, reel: even(20, 13) }
// The sheets were last changed in this edition. A browser keeps a picture for a day, so a changed one needs a new address.
export const EDITION = 2
// The edges of panels over which a creature of this height can look without losing its head behind the top bar. `top` and `low` are the ends of the free part of the screen.
export const seats = (panels, tall, top, low) => panels.filter(r => r.width > 170 && r.top - tall >= top + 4 && r.top < low - 40)
// How low something that flies has to start, so that its swing up and its tilt keep it under the top bar.
export const ceiling = (wide, high, top) => top + high * .05 + wide * .045
export const lasts = reel => reel.reduce((sum, [, ms]) => sum + ms, 0)
// Frames for element.animate: a sheet four poses wide slides behind a window of one pose.
export function frames({ reel, poses }) {
  const total = lasts(reel), rows = Math.ceil(poses / 4); let at = 0
  const list = reel.map(([pose, ms]) => { const one = { transform: `translate(${-(pose % 4) * 25}%, ${-Math.floor(pose / 4) * 100 / rows}%)`, offset: at / total, easing: 'steps(1, end)' }; at += ms; return one })
  return [...list, { ...list.at(-1), offset: 1 }]
}
// Where in the reel a pose begins, in milliseconds.
export const when = (reel, pose) => lasts(reel.slice(0, reel.findIndex(([p]) => p === pose)))

// The creatures. They are photographs that move, and lie over the page but never take a press meant for a button, and are hidden from screen readers.
// None come when the person asked for calm or for less motion, when they are turned off in Settings, or while a question is open.
import { CREATURES, EDITION, ceiling, frames, lasts, seats, when } from '/wizard/beasts.js'
import { whoComes } from '/wizard/who.js'
const between = (a, b) => a + Math.random() * (b - a), less = matchMedia('(prefers-reduced-motion: reduce)')

const small = () => innerWidth < 700
// A creature's sheet behind a window. It is loaded and unpacked before it is shown, so nothing blinks or stutters.
async function moving(name, beast) {
  const sheet = new Image(), box = document.createElement('div'); sheet.alt = ''; sheet.src = `/wizard/art/${name}${small() ? '-s' : ''}.webp?${EDITION}`; await sheet.decode()
  box.className = 'reel'; box.append(sheet); return { box, reel: sheet.animate(frames(beast), { duration: lasts(beast.reel), iterations: Infinity }) }
}

export function magic({ on, calm }) {
  const air = document.createElement('div'); air.className = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.append(air)
  let page = '', room = '', nth = 0, timer
  const may = () => on() && !calm() && !less.matches && !document.hidden && !document.querySelector('dialog[open]')
  const dockTop = () => { const d = document.querySelector('.dock')?.getBoundingClientRect(); return d ? innerHeight - d.top : 0 }
  const size = kind => { const { wide, tall } = CREATURES[kind], k = small() ? .68 : innerWidth < 1100 ? .85 : 1; return [Math.round(wide * k), Math.round(tall * k)] }
  function place(kind, film, style, more = '') { const [wide, tall] = size(kind), box = document.createElement('div'), body = document.createElement('div'); box.className = `beast ${CREATURES[kind].way} ${kind} ${more}`; body.className = 'body'; body.append(film.box); box.append(body); Object.assign(box.style, { width: `${wide}px`, height: `${tall}px`, ...style }); air.append(box); return { box, body } }
  // Over the edge of a panel that is in sight, so it seems to stand behind it.
  const barEnd = () => Math.max(0, document.querySelector('.top')?.getBoundingClientRect().bottom || 0)
  function edge(tall) {
    const low = innerHeight - dockTop()
    const all = seats([...document.querySelectorAll('main .panel, main .station-view, main .cam')].map(n => n.getBoundingClientRect()), tall, barEnd(), low); return all.length ? all[Math.floor(Math.random() * all.length)] : { left: 0, width: innerWidth, top: low }
  }
  async function send(kind) {
    const beast = CREATURES[kind], { way, pace } = beast, asked = `${page} ${room}`; let film
    try { film = await moving(kind, beast) } catch { return }
    if (!may() || asked !== `${page} ${room}`) return
    const left = Math.random() < .5, [wide, tall] = size(kind), side = left ? '' : 'turned', run = (node, list, options) => node.animate(list, { fill: 'both', ...options }), gone = (moves, box) => moves.finished.then(() => box.remove(), () => {})
    if (way === 'peeks') {
      const r = edge(tall), { box, body } = place(kind, film, { left: `${between(Math.max(0, r.left + 8), Math.max(r.left + 9, r.left + r.width - wide - 8))}px`, bottom: `${innerHeight - r.top}px` }, side), stay = Math.max(lasts(beast.reel), 6500)
      gone(run(body, [{ translate: '0 102%' }, { translate: '0 46%', offset: .07 }, { translate: '0 50%', offset: .2 }, { translate: '0 0', offset: .27 }, { translate: '0 0', offset: .93 }, { translate: '0 102%' }], { duration: stay, easing: 'ease-in-out' }), box); return
    }
    if (way === 'drops') { const { box } = place(kind, film, { left: `${between(innerWidth * .08, innerWidth * .9 - wide)}px`, top: '0px' }), down = between(innerHeight * .2, innerHeight * .5); gone(run(box, [{ translate: '0 -240px' }, { translate: `0 ${down}px`, offset: .35 }, { translate: `0 ${down - 26}px`, offset: .5 }, { translate: `0 ${down}px`, offset: .7 }, { translate: '0 -240px' }], { duration: 12000, easing: 'ease-in-out' }), box); return }
    const from = left ? -wide - 20 : innerWidth + 20, to = left ? innerWidth + 20 : -wide - 20, way2 = to - from
    if (way === 'flies') {
      const high = ceiling(wide, innerHeight, barEnd()), { box } = place(kind, film, { left: '0px', top: `${between(high, Math.max(high, innerHeight * .4))}px` }, side), n = 25, list = Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * 6.5; return { translate: `${(from + way2 * i / (n - 1)).toFixed(1)}px ${(Math.sin(t) * innerHeight * .05).toFixed(1)}px`, rotate: `${(Math.cos(t) * (left ? 5 : -5)).toFixed(2)}deg` } })
      gone(run(box, list, { duration: Math.abs(way2) / pace, easing: 'linear' }), box); return
    }
    const { box } = place(kind, film, { left: '0px', bottom: `${dockTop()}px` }, side)
    if (way === 'hops') {
      // Each leap carries it on, in step with its legs.
      const long = lasts(beast.reel), k = wide / beast.wide, hops = Math.ceil(Math.abs(way2) / (beast.far * k)), one = way2 / hops, [a, b] = [when(beast.reel, beast.leap[0]) / long, when(beast.reel, beast.leap[1] + 1) / long]
      const list = Array.from({ length: hops }, (_, i) => [[a, 0, 0], [(a + b) / 2, .5, -46 * k], [b, 1, 0]].map(([t, x, y]) => ({ offset: (i + t) / hops, translate: `${(from + one * (i + x)).toFixed(1)}px ${y}px`, easing: y ? 'ease-in' : t === a ? 'ease-out' : 'linear' }))).flat()
      gone(run(box, [{ offset: 0, translate: `${from}px 0px` }, ...list, { offset: 1, translate: `${to}px 0px` }], { duration: long * hops }), box); return
    }
    // Along the top of the dock. It stops once to look around.
    const walk = Math.abs(way2) / pace, rest = 2200, time = walk + rest, stop = between(.3, .6), at = from + way2 * stop
    gone(run(box, [{ translate: `${from}px 0` }, { translate: `${at}px 0`, offset: walk * stop / time }, { translate: `${at}px 0`, offset: (walk * stop + rest) / time }, { translate: `${to}px 0` }], { duration: time, easing: 'linear' }), box)
    setTimeout(() => { film.reel.pause(); film.reel.currentTime = when(beast.reel, beast.stand) + 1 }, walk * stop); setTimeout(() => film.reel.play(), walk * stop + rest)
  }
  const plan = wait => { clearTimeout(timer); timer = setTimeout(() => { if (may() && air.querySelectorAll('.beast').length < 2) send(whoComes(page, room, nth++)); plan(between(18000, 38000)) }, wait) }

  const clear = () => { for (const n of [...air.querySelectorAll('.beast')]) n.remove() }
  return {
    // The page or the open room changed. Its creature comes soon after.
    at(nextPage, nextRoom) { if (nextPage === page && nextRoom === room) return; page = nextPage; room = nextRoom; nth = 0; clear(); plan(between(1200, 2400)) },
    changed() { clear(); if (may()) plan(1500) }, send,
  }
}

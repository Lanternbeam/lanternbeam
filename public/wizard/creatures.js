// The golden ball and the creatures. They are photographs that move, and lie over the page but never take a press meant for a button, and are hidden from screen readers.
// None come when the person asked for calm or for less motion, when they are turned off in Settings, or while a question is open.
import { BALL, CREATURES, EDITION, ceiling, frames, lasts, seats, when } from '/wizard/beasts.js'
import { whoComes } from '/wizard/who.js'
const between = (a, b) => a + Math.random() * (b - a), less = matchMedia('(prefers-reduced-motion: reduce)')

const small = () => innerWidth < 700
// A creature's sheet behind a window. It is loaded and unpacked before it is shown, so nothing blinks or stutters.
async function moving(name, beast, from) {
  const sheet = new Image(), box = document.createElement('div'); sheet.alt = ''; sheet.src = `${from.folder}${name}${small() ? '-s' : ''}.webp?${from.edition}`; await sheet.decode()
  box.className = 'reel'; box.append(sheet); return { box, reel: sheet.animate(frames(beast), { duration: lasts(beast.reel), iterations: Infinity }) }
}

// `cast` is who can come, and `ball` in it the golden ball of the Great Hall. Galaxy has its own ships and robots; `jumps` says that one that flies leaves when it is pressed.
const OWN = { folder: '/wizard/art/', edition: EDITION, all: CREATURES, who: whoComes, ball: BALL }
export function magic({ on, calm, caught, cast = OWN }) {
  const CREATURES = cast.all
  const air = document.createElement('div'); air.className = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.append(air)
  let page = '', room = '', nth = 0, timer, ball = null, frame = 0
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
    const beast = CREATURES[kind], { way, pace, sway = .05, tilt = 5 } = beast, asked = `${page} ${room}`; let film
    try { film = await moving(kind, beast, cast) } catch { return }
    if (!may() || asked !== `${page} ${room}`) return
    const left = Math.random() < .5, [wide, tall] = size(kind), side = left ? '' : 'turned', run = (node, list, options) => node.animate(list, { fill: 'both', ...options }), gone = (moves, box) => moves.finished.then(() => box.remove(), () => {})
    if (way === 'peeks') {
      const r = edge(tall), { box, body } = place(kind, film, { left: `${between(Math.max(0, r.left + 8), Math.max(r.left + 9, r.left + r.width - wide - 8))}px`, bottom: `${innerHeight - r.top}px` }, side), stay = Math.max(lasts(beast.reel), 6500)
      gone(run(body, [{ translate: '0 102%' }, { translate: '0 46%', offset: .07 }, { translate: '0 50%', offset: .2 }, { translate: '0 0', offset: .27 }, { translate: '0 0', offset: .93 }, { translate: '0 102%' }], { duration: stay, easing: 'ease-in-out' }), box); return
    }
    if (way === 'drops') { const { box } = place(kind, film, { left: `${between(innerWidth * .08, innerWidth * .9 - wide)}px`, top: '0px' }), down = between(innerHeight * .2, innerHeight * .5); gone(run(box, [{ translate: '0 -240px' }, { translate: `0 ${down}px`, offset: .35 }, { translate: `0 ${down - 26}px`, offset: .5 }, { translate: `0 ${down}px`, offset: .7 }, { translate: '0 -240px' }], { duration: 12000, easing: 'ease-in-out' }), box); return }
    const from = left ? -wide - 20 : innerWidth + 20, to = left ? innerWidth + 20 : -wide - 20, way2 = to - from
    if (way === 'flies') {
      const high = ceiling(wide, innerHeight, barEnd()), { box } = place(kind, film, { left: '0px', top: `${between(high, Math.max(high, innerHeight * .4))}px` }, side), n = 25, list = Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * 6.5; return { translate: `${(from + way2 * i / (n - 1)).toFixed(1)}px ${(Math.sin(t) * innerHeight * sway).toFixed(1)}px`, rotate: `${(Math.cos(t) * (left ? tilt : -tilt)).toFixed(2)}deg` } })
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
  const plan = wait => { clearTimeout(timer); timer = setTimeout(() => { if (may() && air.querySelectorAll('.beast').length < 2) send(cast.who(page, room, nth++)); plan(between(18000, 38000)) }, wait) }

  // A press on a ship, when it isn't meant for a button.
  if (cast.jumps) document.addEventListener('pointerdown', e => {
    if (e.target.closest('button, a, input, select, textarea, summary, dialog')) return
    const ship = [...air.querySelectorAll('.flies:not(.leaves)')].find(n => { const r = n.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom })
    if (ship) { ship.classList.add('leaves'); setTimeout(() => ship.remove(), 900) }
  })
  // The golden ball wanders between points and now and then darts. It keeps off the bottom row.
  function fly() {
    cancelAnimationFrame(frame); const want = cast.ball && page === 'dash' && may(); if (!want) { ball?.remove(); ball = null; return }
    if (!ball) { const made = ball = document.createElement('div'); made.className = 'goldwing'; air.append(made); moving('goldwing', cast.ball, cast).then(film => made.append(film.box), () => {}) }
    let x = innerWidth * .5, y = innerHeight * .3, vx = 0, vy = 0, goal = [x, y], until = 0, dart = false, last = performance.now()
    const step = now => {
      if (page !== 'dash' || !may()) return fly()
      frame = requestAnimationFrame(step); const dt = Math.min(.05, (now - last) / 1000); last = now
      if (now > until) { dart = Math.random() < .3; const hover = Math.random() < .3; goal = hover ? [x, y] : [between(60, innerWidth - 60), between(90, (innerHeight - dockTop()) * .82)]; until = now + (hover ? between(1200, 2600) : dart ? 900 : between(1800, 3600)) }
      const pull = dart ? 16 : 4.500, drag = dart ? 5 : 3; vx += ((goal[0] - x) * pull - vx * drag) * dt; vy += ((goal[1] - y) * pull - vy * drag) * dt; x += vx * dt; y += vy * dt
      ball.spot = [x, y]; ball.style.transform = `translate(${x.toFixed(1)}px,${(y + Math.sin(now / 190) * 3).toFixed(1)}px) rotate(${Math.max(-24, Math.min(24, vx * .03)).toFixed(1)}deg)`
    }
    frame = requestAnimationFrame(step)
  }
  // Catching it. A press on a button stays a press on that button.
  if (cast.ball) document.addEventListener('pointerdown', e => {
    if (!ball?.spot || e.target.closest('button, a, input, select, summary, dialog') || Math.hypot(e.clientX - ball.spot[0], e.clientY - ball.spot[1]) > 46) return
    const [x, y] = ball.spot, old = ball; ball = null; cancelAnimationFrame(frame); old.classList.add('caught'); old.style.transform = `translate(${x}px,${y}px)`; caught(); setTimeout(() => { old.remove(); fly() }, 5000)
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fly() })
  const clear = () => { for (const n of [...air.querySelectorAll('.beast')]) n.remove() }
  return {
    // The page or the open room changed. Its creature comes soon after.
    at(nextPage, nextRoom) { if (nextPage === page && nextRoom === room) return; const turned = nextPage !== page; page = nextPage; room = nextRoom; nth = 0; clear(); plan(between(1200, 2400)); if (turned) fly() },
    changed() { clear(); fly(); if (may()) plan(1500) }, send,
  }
}

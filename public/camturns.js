// Whose turn it is to start a live view. Google answers about 10 requests a minute for all Nest cameras of a home together, and starting a view and ending one each count.
// Asking for more only brings refusals, so a camera waits here until there is room. What was used is kept in the browser, because choosing another look opens a new page while Google goes on counting.
// Source: https://developers.google.com/nest/device-access/project/limits. No page access, so it can be tested alone.
export const MOST = 9, MINUTE = 60000, REST = 30000
const KEY = 'camera-turns'

// Home Assistant passes on Google's own words when it was asked too often.
export const tooMany = words => /\b429\b|RESOURCE_EXHAUSTED|too many requests/i.test(words || '')

export function turnsFrom({ store, now = Date.now, later = setTimeout, never = clearTimeout }) {
  let line = [], timer, own = { used: [], until: 0 }
  const open = new Set()
  const read = () => {
    try { const kept = JSON.parse(store.getItem(KEY)); if (kept && Array.isArray(kept.used)) own = { used: kept.used.filter(Number.isFinite), until: Number(kept.until) || 0 } } catch { /* without storage this page counts for itself */ }
    const t = now()
    // A clock that was set back must not keep the cameras waiting.
    own = { used: own.used.filter(at => at <= t && t - at < MINUTE), until: own.until - t > REST ? 0 : own.until }
    return own
  }
  const keep = () => { try { store.setItem(KEY, JSON.stringify(own)) } catch { /* see above */ } }
  const use = n => { if (!n) return; read(); for (let i = 0; i < n; i++) own.used.push(now()); keep() }
  // How long until the one at this place in the line may start, 0 for now.
  const waitFor = place => {
    const t = now(), { used, until } = read(), over = used.length + place + 1 - MOST, free = over <= 0 ? 0 : over <= used.length ? used[over - 1] + MINUTE - t : MINUTE
    return Math.max(free, until - t, 0)
  }
  function serve() {
    never(timer); timer = null
    while (line.length && !waitFor(0)) { const next = line.shift(); use(1); next.go() }
    line.forEach((one, place) => one.wait(Math.ceil(waitFor(place) / 1000)))
    if (line.length) timer = later(serve, 1000)
  }
  return {
    // Calls go when it is this one's turn, and wait with the seconds left until then. Gives back a way out of the line.
    ask(go, wait, first = false) {
      const one = { go, wait }
      if (first) line.unshift(one); else line.push(one)
      serve()
      return () => { line = line.filter(o => o !== one) }
    },
    // Google refused: perhaps another screen or app used the same minute.
    refused() { read(); own.until = now() + REST; keep() },
    // Ending a view that had started counts too.
    opened(view) { open.add(view) },
    closed(view) { if (open.delete(view)) use(1) },
    // Home Assistant ends every view of a page that is left.
    left() { use(open.size); open.clear() },
  }
}

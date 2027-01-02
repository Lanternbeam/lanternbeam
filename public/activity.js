// Keeps the record of visits for the People tab: time in use, and the tabs, rooms and links opened. What someone does with a device isn't part of it.
// `post` reaches this site's /activity. Nothing here touches the page, so it can be tested alone.
const IDLE = 2 * 60000, STEP = 5000, REPORT = 60000

export function visitRecorder({ post, where, visible, resume, keep, now = Date.now }) {
  let visit = null, starting = null, queue = [], used = 0, touched = now(), stepped = now(), reported = now(), sending = false
  const begin = (from, signedIn) => starting ||= post('start', { visit: from, signedIn }).then(r => {
    if (!r?.visit) return
    visit = r.visit; keep(visit)
    if (!r.same && queue[0]?.kind !== 'page') queue.unshift({ at: now(), kind: 'page', what: where() })
  }).catch(() => {}).finally(() => { starting = null })

  // Time counts while the page is on screen and was touched in the last two minutes, so a screen left on doesn't add up.
  const count = () => { const t = now(); if (visible() && t - touched <= IDLE) used += Math.min(t - stepped, 2 * STEP); stepped = t }

  async function report(last = false) {
    count()
    if (sending && !last || !used && !queue.length) return
    if (!visit) { if (!last) await begin(null); if (!visit) return }
    const events = queue.slice(0, 50), spent = used, t = now()
    queue = queue.slice(events.length); used = 0; reported = t; sending = true
    const back = () => { queue = [...events, ...queue].slice(-200); used += spent }
    try {
      const r = await post('beat', { visit, seconds: spent / 1000, events: events.map(e => ({ kind: e.kind, what: e.what, ago: t - e.at })) }, last)
      // After half an hour without a report, the next one belongs to a new visit.
      if (r?.ended) { visit = null; back(); used = Math.min(used, 2 * STEP); sending = false; await begin(null) }
    } catch { back() } finally { sending = false }
  }
  return {
    start: signedIn => begin(resume(), signedIn).then(() => report()),
    touch() { touched = now() },
    note(kind, what) { touched = now(); const last = queue.at(-1); if (last?.kind !== kind || last.what !== what) queue.push({ at: now(), kind, what }) },
    step() { count(); if (now() - reported >= REPORT) return report() },
    report,
  }
}

const NAMES = { dash: 'Dashboard', rooms: 'Rooms', map: 'Map', lights: 'Lights', temps: 'Temperature', printers: 'Bambu', solar: 'Solar', bed: 'Sleep Number', people: 'People', settings: 'Settings', security: 'Security', devices: 'Devices', insights: 'Insights', automations: 'Automations', integrations: 'Integrations', calendar: 'Calendar', map3d: '3D Map' }
export const eventWords = e => e.kind === 'page' ? `Opened ${NAMES[e.what] || String(e.what).replace(/^custom-/, '')}` : e.kind === 'room' ? `Opened the room ${e.what}` : e.kind === 'out' ? 'Signed out' : `Went to ${e.what}`

export function spentWords(seconds) {
  const min = Math.round(seconds / 60)
  return seconds < 60 ? 'less than a minute' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`
}

export const timeWords = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export function whenWords(at, now = new Date()) {
  const d = new Date(at), midnight = new Date(now); midnight.setHours(0, 0, 0, 0)
  const yesterday = new Date(midnight); yesterday.setDate(yesterday.getDate() - 1)
  return `${d >= midnight ? 'Today' : d >= yesterday ? 'Yesterday' : d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeWords(at)}`
}

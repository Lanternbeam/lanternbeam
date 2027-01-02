// What this page keeps itself, in the SQLite storage of one Durable Object: the record of visits (who opened this page, how long they used it and what they opened),
// which cameras view only people see, what was chosen in the Settings tab, which calendars are shown (not what is in them), the logo, and the map of the home with its floor plans.
// No addresses, passwords or logins are kept. Records of visits go after 90 days.
const DAY = 86400000
export const KEEP = 90 * DAY, PAUSE = 30 * 60000
const MOST = 1000
const PAGES = ['dash', 'rooms', 'map', 'lights', 'temps', 'printers', 'solar', 'bed', 'people', 'settings', 'security', 'devices', 'insights', 'automations', 'integrations', 'calendar', 'map3d']

// Only known pages, and the name of a room or link, so the record can't be filled with anything else.
const named = v => typeof v === 'string' && v.length > 0 && v.length <= 80
const known = e => e && (e.kind === 'page' ? PAGES.includes(e.what) || /^custom-[a-z0-9-]{1,30}$/.test(e.what) : e.kind === 'out' ? e.what === 'out' : ['room', 'link'].includes(e.kind) && named(e.what))
const amount = (v, most) => Number.isFinite(v) ? Math.min(Math.max(v, 0), most) : 0

export class Activity {
  constructor(state) {
    this.sql = state.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS people(user TEXT PRIMARY KEY, signed_in INTEGER)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY, user TEXT NOT NULL, started INTEGER NOT NULL, seen INTEGER NOT NULL, seconds REAL NOT NULL DEFAULT 0, events INTEGER NOT NULL DEFAULT 0)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS events(visit TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY, value TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL, added INTEGER NOT NULL)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS visits_by_user ON visits(user, started)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS events_by_visit ON events(visit)')
  }
  rows(query, ...values) { return this.sql.exec(query, ...values).toArray() }

  // Only the Worker can reach this, after it has checked who is asking.
  async fetch(request) {
    const input = await request.json(), act = { start: this.start, beat: this.beat, read: this.read, cameras: this.cameras, allow: this.allow, settings: this.settings, set: this.set, map: this.map, draw: this.draw, plan: this.plan, addPlan: this.addPlan, calendar: this.calendar, mark: this.mark, release: this.release, noteRelease: this.noteRelease, logo: this.logo, wear: this.wear, house: this.house, build: this.build }[input.act]
    return Response.json(act ? act.call(this, input) : {})
  }

  kept(name) {
    const [row] = this.rows('SELECT value FROM settings WHERE name = ?', name)
    return row ? JSON.parse(row.value) : null
  }
  keep(name, value) { this.rows('INSERT INTO settings(name, value) VALUES(?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value', name, JSON.stringify(value)) }

  // null until an administrator has chosen.
  cameras() {
    return { cameras: this.kept('cameras') }
  }
  allow({ cameras }) {
    this.keep('cameras', cameras)
    return this.cameras()
  }
  settings() { return { settings: this.kept('page') } }
  set({ settings }) {
    this.keep('page', settings)
    return this.settings()
  }

  // null while the page shows logo.svg of the custom folder.
  logo() { return { logo: this.kept('logo') } }
  wear({ logo }) {
    this.keep('logo', logo)
    return {}
  }

  // null until an administrator turns the calendar on.
  calendar() { return { calendar: this.kept('calendar') } }
  mark({ calendar }) {
    this.keep('calendar', calendar)
    return this.calendar()
  }

  // The newest release of Lanternbeam and when GitHub was asked, so it isn't asked for every visit.
  release() { return { release: this.kept('release') } }
  noteRelease({ release }) {
    this.keep('release', release)
    return this.release()
  }

  // Pictures that no floor uses any more go when the map is saved. A new one gets an hour, because its floor is saved right after it.
  map() { return { map: this.kept('map') } }
  draw({ map }, now = Date.now()) {
    this.keep('map', map)
    const used = new Set(map.floors.map(f => f.plan))
    for (const { id } of this.rows('SELECT id FROM plans WHERE added < ?', now - 3600000)) if (!used.has(id)) this.rows('DELETE FROM plans WHERE id = ?', id)
    return this.map()
  }
  // The 3D map, in one piece. null takes it away.
  house() { return { house: this.kept('house') } }
  build({ house }) {
    this.keep('house', house)
    return this.house()
  }
  plan({ id }) { return { plan: this.rows('SELECT type, data FROM plans WHERE id = ?', id)[0] || null } }
  addPlan({ type, data }, now = Date.now()) {
    if (this.rows('SELECT COUNT(*) AS n FROM plans')[0].n >= 30) return { full: true }
    const id = crypto.randomUUID()
    this.rows('INSERT INTO plans(id, type, data, added) VALUES(?, ?, ?, ?)', id, type, data, now)
    return { id }
  }

  // A reload soon after goes on with the same visit.
  start({ user, visit, signedIn }, now = Date.now()) {
    this.rows('DELETE FROM events WHERE visit IN (SELECT id FROM visits WHERE seen < ?)', now - KEEP)
    this.rows('DELETE FROM visits WHERE seen < ?', now - KEEP)
    this.rows('DELETE FROM people WHERE signed_in < ? AND user NOT IN (SELECT user FROM visits)', now - KEEP)
    if (signedIn) this.rows('INSERT INTO people(user, signed_in) VALUES(?, ?) ON CONFLICT(user) DO UPDATE SET signed_in = excluded.signed_in', user, now)
    else if (visit && this.rows('SELECT 1 FROM visits WHERE id = ? AND user = ? AND seen >= ?', visit, user, now - PAUSE).length) return { visit, same: true }
    const id = crypto.randomUUID()
    this.rows('INSERT INTO visits(id, user, started, seen) VALUES(?, ?, ?, ?)', id, user, now, now)
    return { visit: id }
  }

  beat({ visit, seconds, events }, now = Date.now()) {
    const [was] = this.rows('SELECT seen, events FROM visits WHERE id = ?', visit)
    if (!was || now - was.seen > PAUSE) return { ended: true }
    const fresh = (Array.isArray(events) ? events : []).filter(known).slice(0, Math.min(50, Math.max(0, MOST - was.events)))
    for (const e of fresh) this.rows('INSERT INTO events(visit, at, kind, what) VALUES(?, ?, ?, ?)', visit, Math.round(now - amount(e.ago, PAUSE)), e.kind, e.what)
    // Nobody can have used the page for longer than it has been since the last report.
    this.rows('UPDATE visits SET seen = ?, seconds = seconds + ?, events = events + ? WHERE id = ?', now, amount(seconds, (now - was.seen) / 1000 + 1), fresh.length, visit)
    return {}
  }

  read({ user }, now = Date.now()) {
    if (user) {
      const visits = this.rows('SELECT id, started, seconds FROM visits WHERE user = ? ORDER BY started DESC LIMIT 30', user)
      return { visits: visits.map(v => ({ started: v.started, seconds: v.seconds, events: this.rows('SELECT at, kind, what FROM events WHERE visit = ? ORDER BY at, rowid', v.id) })) }
    }
    const people = {}, of = id => people[id] ||= { signedIn: null, last: null, week: 0 }
    for (const p of this.rows('SELECT user, signed_in FROM people')) of(p.user).signedIn = p.signed_in
    for (const v of this.rows('SELECT user, started, seconds FROM visits ORDER BY started')) { const p = of(v.user); p.last = { started: v.started, seconds: v.seconds }; if (v.started > now - 7 * DAY) p.week += v.seconds }
    return { people, since: this.rows('SELECT MIN(started) AS at FROM visits')[0].at }
  }
}

// Home Assistant says who a login belongs to. It only answers that over a WebSocket.
export async function whoIs(home, token) {
  const ws = new WebSocket(home.replace(/^https/, 'wss') + '/api/websocket')
  let timer
  try {
    return await new Promise((done, failed) => {
      timer = setTimeout(() => failed(new Error('No answer')), 10000)
      ws.addEventListener('error', () => failed(new Error('No answer')))
      ws.addEventListener('close', () => failed(new Error('Closed')))
      ws.addEventListener('message', ({ data }) => {
        const m = JSON.parse(data)
        if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }))
        else if (m.type === 'auth_invalid') done(null)
        else if (m.type === 'auth_ok') ws.send(JSON.stringify({ id: 1, type: 'auth/current_user' }))
        else if (m.id === 1) done(m.success ? { id: m.result.id, admin: m.result.is_admin === true } : null)
      })
    })
  } finally { clearTimeout(timer); try { ws.close() } catch { /* already closed */ } }
}

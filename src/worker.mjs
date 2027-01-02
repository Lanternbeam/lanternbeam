import { homeAddress } from './address.mjs'
import { whoIs } from './activity.mjs'
import { checkedCalendar, connect } from './calendar.mjs'
import { checkedHouse, MOST_HOUSE } from './house.mjs'
import { openLine } from './line.mjs'
import { checkedLogo, MOST_LOGO } from './logo.mjs'
import { checkedMap, checkedPlan, isPlan, MOST_PLAN } from './map.mjs'
import { checked } from './settings.mjs'
import { latest } from './updates.mjs'
export { Activity } from './activity.mjs'

// Passes a sign-in from the page to Home Assistant, which only accepts one from its own pages.
// The password and code go straight on and are never stored or logged. Also keeps the record of visits, which cameras view only people see, the choices in the Settings tab, which calendars are shown, the logo, and the map of the home. Everything else is static files.
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } })
const text = v => typeof v === 'string' && v.length > 0 && v.length <= 1024

const record = (env, input) => env.ACTIVITY.get(env.ACTIVITY.idFromName('visits')).fetch('https://activity/', { method: 'POST', body: JSON.stringify(input) }).then(r => r.json())
const isVisit = v => /^[a-f0-9-]{36}$/.test(v)

const tokenOf = request => request.headers.get('Authorization')?.match(/^Bearer (\S{1,2048})$/)?.[1]
const asker = async (request, env) => {
  const token = tokenOf(request)
  return token ? whoIs(homeAddress(env.HOME_ADDRESS), token) : null
}

// Starting a visit and reading the record need a Home Assistant login, which is checked there and not kept. Reports only need the visit's own random id.
async function activity(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  if (act === 'beat') return isVisit(input.visit) ? json(await record(env, { act, visit: input.visit, seconds: input.seconds, events: input.events })) : json({ error: 'Not allowed.' }, 400)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'start') return json(await record(env, { act, user: who.id, visit: isVisit(input.visit) ? input.visit : null, signedIn: input.signedIn === true }))
  return who.admin ? json(await record(env, { act, user: text(input.user) ? input.user : null })) : json({ error: 'Only administrators can see this.' }, 403)
}

// Anyone signed in may ask which cameras view only people see, because their page needs it. Only administrators may choose.
const isCameraList = v => Array.isArray(v) && v.length <= 200 && v.every(id => typeof id === 'string' && id.length <= 255 && /^camera\.[a-z0-9_]+$/.test(id))
async function cameras(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `cameras-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'cameras' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  return isCameraList(input.cameras) ? json(await record(env, { act: 'allow', cameras: input.cameras })) : json({ error: 'Not allowed.' }, 400)
}

// Anyone signed in may read the choices made in the Settings tab, because the page is drawn with them. Only administrators may change them.
async function settings(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `settings-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'settings' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  const wanted = checked(input.settings)
  return wanted ? json(await record(env, { act: 'set', settings: wanted })) : json({ error: 'Not allowed.' }, 400)
}

// The map of the home. Floor plans show where people live, so they are never among the site's own files, which anyone can open. Anyone signed in may see them, and only administrators may change them.
async function mapOf(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `map-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'map' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  const map = checkedMap(input.map)
  return map ? json(await record(env, { act: 'draw', map })) : json({ error: 'Not allowed.' }, 400)
}
// The 3D map of the home shows where people live too, so it is kept and guarded the same way. Saving null takes it away.
async function house(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `house-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'house' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  const wanted = checkedHouse(input.house)
  return wanted || input.house === null ? json(await record(env, { act: 'build', house: wanted })) : json({ error: 'Not allowed.' }, 400)
}
async function plan(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `plan-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return isPlan(input.id) ? json(await record(env, { act: 'plan', id: input.id })) : json({ error: 'Not allowed.' }, 400)
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  const picture = checkedPlan(input)
  return picture ? json(await record(env, { act: 'addPlan', ...picture })) : json({ error: 'Not allowed.' }, 400)
}
// The logo an administrator chose. It may hold a name, so it isn't among the site's own files either. Saving null goes back to the one in the custom folder.
async function logo(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `logo-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'logo' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  const picture = checkedLogo(input.logo)
  return picture || input.logo === null ? json(await record(env, { act: 'wear', logo: picture })) : json({ error: 'Not allowed.' }, 400)
}
// Which calendars are shown. What a calendar holds is never kept here: the page reads it from Home Assistant. Connecting one passes the sign-in on to Home Assistant, which checks for itself that an administrator asks.
async function calendar(act, input, request, env) {
  if (!(await env[act === 'connect' ? 'LOGIN_LIMIT' : 'ACTIVITY_LIMIT'].limit({ key: `calendar-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.', problem: 'Too many tries. Wait a minute, then try again.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (act === 'read') return json(await record(env, { act: 'calendar' }))
  if (!who.admin) return json({ error: 'Only administrators can change this.' }, 403)
  if (act === 'connect') return json(await connect(homeAddress(env.HOME_ADDRESS), tokenOf(request), input))
  const wanted = checkedCalendar(input.calendar)
  return wanted ? json(await record(env, { act: 'mark', calendar: wanted })) : json({ error: 'Not allowed.' }, 400)
}
// Whether a newer release is out. Administrators only, because only they can do something about it.
async function updates(act, input, request, env) {
  if (!(await env.ACTIVITY_LIMIT.limit({ key: `updates-${act}:${request.headers.get('CF-Connecting-IP')}` })).success) return json({ error: 'Too many requests.' }, 429)
  const who = await asker(request, env)
  if (!who) return json({ error: 'Sign in first.' }, 401)
  if (!who.admin) return json({ error: 'Only administrators can see this.' }, 403)
  const { version, log, versions = [], failed } = await latest((await record(env, { act: 'release' })).release, release => record(env, { act: 'noteRelease', release }), input.again === true)
  return json({ version, log, versions, failed: !!failed })
}
const PARTS = { updates, calendar, activity, cameras, settings, map: mapOf, plan, logo, house }
// The longest message each part takes. A map holds many places, the settings hold shared widgets, and a plan is a picture.
export const LONGEST = { '/map/save': 131072, '/settings/save': 131072, '/plan/save': MOST_PLAN + 200, '/logo/save': MOST_LOGO + 200, '/house/save': MOST_HOUSE + 200 }

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url)
    const [, part, act] = pathname.match(/^\/(activity)\/(start|beat|read)$/) || pathname.match(/^\/(cameras|settings|map|plan|calendar|logo|house)\/(read|save)$/) || pathname.match(/^\/(calendar)\/(connect)$/) || pathname.match(/^\/(updates)\/(read)$/) || []
    if (pathname !== '/login' && !act) return new Response('Not found', { status: 404 })
    if (request.method !== 'POST') return json({ error: 'Not allowed.' }, 405)
    if (request.headers.get('Origin') !== origin || !request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'Not allowed.' }, 403)
    const home = homeAddress(env.HOME_ADDRESS)
    if (!home) return json({ error: env.HOME_ADDRESS ? 'The Home Assistant address saved for this page is not a Nabu Casa address. It should look like https://abcdef123.ui.nabu.casa.' : 'This page has not been linked to a home yet.' }, 503)

    let input
    try { const raw = await request.text(); input = raw.length <= (LONGEST[pathname] || (act ? 16384 : 4096)) && JSON.parse(raw) } catch { /* answered below */ }
    if (act) {
      if (!input || typeof input !== 'object') return json({ error: 'Not allowed.' }, 400)
      try { return await PARTS[part](act, input, request, env) } catch { return json({ error: 'This could not be reached.' }, 502) }
    }
    const first = text(input?.username) && text(input?.password), second = /^[a-f0-9]{32}$/.test(input?.flow) && text(input?.code)
    if (!first && !second) return json({ error: 'Enter your username and password.' }, 400)

    // Home Assistant has no limit of its own unless one is set up, so guesses are limited per visitor and per name.
    const keys = [`ip:${request.headers.get('CF-Connecting-IP')}`, first ? `name:${input.username.trim().toLowerCase()}` : `flow:${input.flow}`]
    for (const key of keys) if (!(await env.LOGIN_LIMIT.limit({ key })).success) return json({ error: 'Too many tries. Wait a minute, then try again.' }, 429)

    const client_id = origin + '/'
    let line
    const post = (path, body) => body instanceof URLSearchParams ? line.post(path, 'application/x-www-form-urlencoded', body.toString()) : line.post(path, 'application/json', JSON.stringify(body))
    // Home Assistant answered, but not with anything a sign-in expects. Its own short reason helps to find out why.
    const stuck = (at, { status, data }) => json({ error: `Home Assistant answered, but did not take the sign-in (${at} ${status}${text(data?.message) ? `: ${data.message.slice(0, 80)}` : ''}).` }, 502)
    try {
      line = await openLine(home)
      const sendCode = () => post(`/auth/login_flow/${flow}`, { client_id, code: input.code.replace(/\s/g, '') })
      let flow = input.flow, step, whole = false
      if (first) {
        const begun = await post('/auth/login_flow', { client_id, redirect_uri: client_id, handler: ['homeassistant', null] })
        flow = begun.data?.flow_id
        if (begun.status !== 200 || !flow) return stuck('start', begun)
        step = await post(`/auth/login_flow/${flow}`, { client_id, username: input.username.trim(), password: input.password })
        if (step.data?.step_id === 'select_mfa_module') {
          const ways = (step.data.data_schema?.[0]?.options || []).map(o => Array.isArray(o) ? o[0] : o)
          step = await post(`/auth/login_flow/${flow}`, { client_id, multi_factor_auth_module: ways.includes('totp') ? 'totp' : ways[0] })
        }
        // A code from an authenticator app works for a new sign-in too, so the page sends it with the name and password and everything stays on one connection. A code that was sent as a message belongs to the sign-in that asked for it.
        whole = step.data?.step_id === 'mfa' && step.data.description_placeholders?.mfa_module_id === 'totp'
        if (whole && text(input.code)) step = await sendCode()
      } else step = await sendCode()

      const { status, data } = step
      if (status === 403) return json({ error: 'Home Assistant does not let this account sign in from outside your home.' }, 403)
      if (status === 404 || data?.type === 'abort' || data?.message === 'IP address changed') return json({ error: 'That sign-in ran out. Start again.', restart: true }, 401)
      if (data?.type === 'form') {
        if (data.step_id === 'mfa') return json({ flow, whole, error: data.errors?.base ? 'That code is not right. Try the newest one.' : undefined }, data.errors?.base ? 401 : 200)
        if (data.errors?.base === 'invalid_auth') return json({ error: 'That username or password is not right.' }, 401)
      }
      if (data?.type !== 'create_entry' || !text(data.result)) return stuck('check', step)
      const token = await post('/auth/token', new URLSearchParams({ grant_type: 'authorization_code', code: data.result, client_id }))
      if (token.status !== 200 || !token.data?.refresh_token) return json({ error: 'Home Assistant did not accept this account.' }, 403)
      const { access_token, refresh_token, expires_in, token_type } = token.data
      return json({ login: { access_token, refresh_token, expires_in, token_type, hassUrl: home, clientId: client_id } })
    } catch { return json({ error: 'Home Assistant could not be reached. Check that it is running and that remote access is on.' }, 502) } finally { line?.close() }
  },
}

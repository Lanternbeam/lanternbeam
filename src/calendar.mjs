// The calendar choices an administrator saves, and the way a new calendar gets connected.
// Home Assistant signs in to Apple or Google and keeps what that takes. This only passes it on, once, and never stores or logs it.
import { appleFields, googleFields, linkFields } from '../public/calendar.js'

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
export function checkedCalendar(v) {
  const ok = isObject(v) && ['on', 'today', 'guests'].every(k => typeof v[k] === 'boolean') && Array.isArray(v.show) && v.show.length <= 30 && v.show.every(id => typeof id === 'string' && /^calendar\.[a-z0-9_]{1,240}$/.test(id))
  return ok ? { on: v.on, show: [...new Set(v.show)], today: v.today, guests: v.guests } : null
}

const WAYS = {
  apple: { handler: 'caldav', read: appleFields, fields: x => ({ url: 'https://caldav.icloud.com/', username: x.username, password: x.password, verify_ssl: true }) },
  google: { handler: 'remote_calendar', read: googleFields, fields: x => ({ calendar_name: x.name, url: x.url, verify_ssl: true }) },
  link: { handler: 'remote_calendar', read: linkFields, fields: x => ({ calendar_name: x.name, url: x.url, verify_ssl: true }) },
}
const WORDS = {
  apple: { invalid_auth: 'Apple did not accept that. Check the email address and make a new app-specific password.', cannot_connect: 'Home Assistant could not reach Apple’s calendars. Try again in a few minutes.' },
  google: { forbidden: 'Google did not accept that address. Copy the secret address again.', cannot_connect: 'Google did not give this calendar. Copy the secret address again.', timeout_connect: 'Google took too long to answer. Try again.', invalid_ics_file: 'What Google sent could not be read as a calendar.' },
  link: { forbidden: 'That calendar is not public. Its page wants a sign-in.', cannot_connect: 'No calendar answered at that link. Check that it is public and copied whole.', timeout_connect: 'That calendar took too long to answer. Try again.', invalid_ics_file: 'That link opens something else than a calendar. Look for one that says iCal, ICS or webcal.' },
}
const NO = 'Home Assistant could not connect this calendar.'

// Adds the integration in Home Assistant as the administrator who asks. Gives { done } or { problem }.
export async function connect(home, token, input) {
  const way = Object.hasOwn(WAYS, input?.kind) ? WAYS[input.kind] : null, asked = way?.read(input)
  if (!asked || asked.problem) return { problem: asked?.problem || NO }
  const call = async (method, path, body) => { const r = await fetch(`${home}/api/config/config_entries/flow${path}`, { method, redirect: 'manual', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) }); return { status: r.status, data: await r.json().catch(() => null) } }
  const begun = await call('POST', '', { handler: way.handler }), id = begun.data?.flow_id
  if (begun.status === 404) return { problem: 'Your Home Assistant is too old for this. Update it, then try again.' }
  if (begun.status !== 200 || begun.data.type !== 'form' || !/^[A-Za-z0-9]{1,64}$/.test(id)) return { problem: NO }
  // Older versions ask for less, and refuse what they don't know.
  const known = new Set((begun.data.data_schema || []).map(f => f.name)), fields = Object.fromEntries(Object.entries(way.fields(asked)).filter(([k]) => known.has(k)))
  const { data } = await call('POST', `/${id}`, fields)
  if (data?.type === 'create_entry') return { done: true }
  if (data?.type === 'abort') return data.reason === 'already_configured' ? { problem: 'This calendar is already connected. Turn it on in the list above. To change its password, use Settings, Devices & services in Home Assistant.' } : { problem: NO }
  // The unfinished form would otherwise wait in Home Assistant.
  await call('DELETE', `/${id}`).catch(() => {})
  return { problem: WORDS[input.kind][data?.errors?.base] || NO }
}

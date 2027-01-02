// Signs in through this site's /login, which passes the password to Home Assistant and keeps nothing. The login that comes back stays in this browser.
import { Auth } from '/vendor/haws/auth.js'
import { rememberLogo } from '/logo.js'
import { normalizeAddress } from '/model.js'

const KEY = 'ha-login'
const save = data => data ? localStorage.setItem(KEY, JSON.stringify(data)) : localStorage.removeItem(KEY)
export const forget = () => { save(null); rememberLogo(localStorage, null) }

// Gives { done }, { flow } when a code is needed, or { error }.
export async function signIn(fields) {
  let reply, answer
  try { reply = await fetch('/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) }); answer = await reply.json() }
  catch { return { error: 'This page could not be reached. Check your connection and try again.' } }
  if (!answer.login) return answer
  save({ ...answer.login, expires: Date.now() + answer.login.expires_in * 1000 })
  try { sessionStorage.setItem('just-signed-in', '1') } catch { /* only the record of visits needs it */ }
  return { done: true }
}

// Reaches what this site keeps itself. Everything but a report of a visit shows who is asking.
export async function sitePost(auth, path, body, last = false) {
  const headers = { 'Content-Type': 'application/json' }
  if (path !== '/activity/beat') { if (auth.expired) await auth.refreshAccessToken(); headers.Authorization = `Bearer ${auth.accessToken}` }
  const reply = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body), keepalive: last })
  if (!reply.ok) throw new Error(`${path} ${reply.status}`)
  return reply.json()
}
export const activityPost = (auth, act, body, last) => sitePost(auth, `/activity/${act}`, body, last)
export const camerasPost = (auth, act, body = {}) => sitePost(auth, `/cameras/${act}`, body)

// The map of the home, and the pictures of its floors.
export const mapPost = (auth, act, body = {}) => sitePost(auth, `/map/${act}`, body)
export const housePost = (auth, act, body = {}) => sitePost(auth, `/house/${act}`, body)
export const planPost = (auth, act, body = {}) => sitePost(auth, `/plan/${act}`, body)
export const settingsPost = (auth, act, body = {}) => sitePost(auth, `/settings/${act}`, body)
// Which calendars are shown, and connecting one.
export const calendarPost = (auth, act, body = {}) => sitePost(auth, `/calendar/${act}`, body)

export function currentLogin() {
  const data = JSON.parse(localStorage.getItem(KEY) || 'null')
  return data && normalizeAddress(data.hassUrl) === data.hassUrl ? new Auth(data, save) : null
}

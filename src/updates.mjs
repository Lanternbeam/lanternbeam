// Asks GitHub which release of Lanternbeam is the newest and what its version log says. It sends nothing about the home or who asks, and the page itself never contacts GitHub.
import { PROJECT, byNumber, isNewer, isVersion } from '../public/updates.js'
const HOUR = 3600000, WAIT = 8000
const RAW = PROJECT.replace('https://github.com/', 'https://raw.githubusercontent.com/')
export const MOST_LOG = 60000

// A good answer counts for 10 minutes, so a new release shows the next time the page is opened, and a failed try for an hour.
export const isOld = (kept, now = Date.now()) => !kept || now - kept.at >= (kept.failed ? HOUR : HOUR / 6) || kept.at > now

// The releases in git's own list of tags, newest first. A tag newer than the newest release isn't published yet.
export const releases = (refs, newest) => [...new Set([newest, ...[...refs.matchAll(/ refs\/tags\/v(\d+\.\d+\.\d+)$/gm)].map(m => m[1])])].filter(v => isVersion(v) && !isNewer(v, newest)).sort(byNumber).slice(0, 100)

const get = url => fetch(url, { headers: { 'User-Agent': 'Lanternbeam' }, signal: AbortSignal.timeout(WAIT) })
export async function newestRelease() {
  const page = await get(`${PROJECT}/releases/latest`), version = page.url.match(/\/releases\/tag\/v([\d.]+)$/)?.[1]
  await page.body?.cancel()
  if (!page.ok || !isVersion(version)) throw new Error('No release found')
  const [log, tags] = await Promise.all([get(`${RAW}/v${version}/CHANGELOG.md`), get(`${PROJECT}.git/info/refs?service=git-upload-pack`)])
  return { version, log: log.ok ? (await log.text()).slice(0, MOST_LOG) : '', versions: tags.ok ? releases(await tags.text(), version) : [version] }
}
// What is kept, asked again when it is old, or when someone asks to check and the last try is over a minute ago. `keep` stores it.
export async function latest(kept, keep, again = false, now = Date.now()) {
  if (!isOld(kept, now) && !(again && now - kept.at >= 60000)) return kept
  let next
  try { next = { ...await newestRelease(), at: now } } catch { next = { version: kept?.version ?? null, log: kept?.log ?? '', versions: kept?.versions ?? [], at: now, failed: true } }
  await keep(next); return next
}

// Brings a newer version of Lanternbeam into your copy and keeps your own changes.
//   npm run update                 the newest release
//   npm run update -- --to 1.5.0   that release, also an older one
//   npm run update -- --preview    the newest work, before it is released
//   npm run update -- --check      only says whether there is one
// It combines three things: the version you started from, the new version, and your copy. Your custom folder and workflows are never touched.
// If you and the new version changed the same lines of another file, nothing is changed and the files are listed.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

export const YOURS = ['public/custom', '.github/workflows']
const BASE = '.lanternbeam-version', REFS = 'refs/lanternbeam'
const isYours = path => YOURS.some(p => path === p || path.startsWith(p + '/')) || path === BASE
const order = v => v.slice(1).split('.').map(Number)
export const newest = tags => tags.filter(t => /^v\d+\.\d+\.\d+$/.test(t)).sort((a, b) => { const x = order(a), y = order(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] }).at(-1)

// to: a version to go to, newer or older. Going back takes out what Lanternbeam added since, and keeps what you changed.
export function update({ cwd = '.', source, preview = false, check = false, to: wanted = null }) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).trim()
  const file = name => `${cwd}/${name}`, has = ref => { try { return git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`) } catch { return null } }
  if (git('status', '--porcelain', '--untracked-files=no')) return { status: 'unsaved' }
  git('fetch', '--no-tags', '--force', source, `+refs/tags/v*:${REFS}/tags/v*`, `+refs/heads/main:${REFS}/main`)
  const now = JSON.parse(readFileSync(file('package.json'), 'utf8')).version
  const from = existsSync(file(BASE)) ? has(readFileSync(file(BASE), 'utf8').trim()) : has(`${REFS}/tags/v${now}`)
  if (!from) return { status: 'unknown', now }
  if (wanted && (!/^\d+\.\d+\.\d+$/.test(wanted) || !has(`${REFS}/tags/v${wanted}`))) return { status: 'missing', now, version: wanted }
  const tag = wanted ? `v${wanted}` : newest(git('for-each-ref', '--format=%(refname:lstrip=3)', `${REFS}/tags`).split('\n')), to = has(preview ? `${REFS}/main` : `${REFS}/tags/${tag}`)
  if (!to) return { status: 'unknown', now }
  const version = JSON.parse(git('show', `${to}:package.json`)).version, name = preview ? `${version} preview` : version
  // Someone who took a preview already has everything in an older release.
  const included = from === to || !wanted && (() => { try { git('merge-base', '--is-ancestor', to, from); return true } catch { return false } })()
  if (included) return { status: wanted ? 'same' : 'current', now }
  const back = newest([`v${now}`, `v${version}`]) === `v${now}` && now !== version
  if (check) return { status: 'available', now, version: name }

  let out
  try { out = git('merge-tree', '--write-tree', '--name-only', '--no-messages', `--merge-base=${from}`, 'HEAD', to) }
  catch (e) { if (e.status !== 1) throw e; out = e.stdout.trim() }
  const [tree, ...files] = out.split('\n').filter(Boolean), clashes = files.filter(f => !isYours(f))
  if (clashes.length) return { status: 'clash', now, version: name, files: clashes }

  // The combined files, with your own folders put back exactly as they were.
  git('read-tree', tree)
  for (const path of YOURS) {
    git('rm', '-r', '-q', '--cached', '--force', '--ignore-unmatch', '--', path)
    const mine = git('ls-tree', '-r', '--full-tree', 'HEAD', '--', path)
    if (mine) execFileSync('git', ['update-index', '--index-info'], { cwd, input: mine + '\n' })
  }
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd, input: to + '\n', encoding: 'utf8' }).trim()
  git('update-index', '--add', '--cacheinfo', `100644,${blob},${BASE}`)
  const commit = git('commit-tree', git('write-tree'), '-p', 'HEAD', '-m', `${back ? 'Go back to Lanternbeam' : 'Update Lanternbeam to'} ${name}`)
  git('read-tree', 'HEAD'); git('update-index', '-q', '--refresh'); git('merge', '-q', '--ff-only', commit)
  return { status: 'updated', now, version: name, ...back && { back } }
}

if (process.argv[1]?.endsWith('update.mjs')) {
  const flags = process.argv.slice(2), after = name => flags.includes(name) ? flags[flags.indexOf(name) + 1] || '' : null
  const source = after('--source') || process.env.LANTERNBEAM_SOURCE || JSON.parse(readFileSync('package.json', 'utf8')).repository.url
  const r = update({ source, preview: flags.includes('--preview'), check: flags.includes('--check'), to: after('--to')?.replace(/^v/, '') ?? null })
  const says = {
    unsaved: 'You have changes that are not committed. Commit them first, then run this again. Nothing was changed.',
    unknown: `Could not find which version this copy (${r.now}) started from. Nothing was changed. See docs/update.md.`,
    current: `You already have the newest version (${r.now}).`,
    same: `This copy is already on ${r.now}.`,
    missing: `There is no release ${r.version}. Nothing was changed. All releases: ${source}/releases`,
    available: `Version ${r.version} is available. You have ${r.now}.`,
    updated: `${r.back ? 'Went back' : 'Updated'} from ${r.now} to ${r.version}. Your own changes are kept. To undo it: git revert HEAD`,
    clash: `Version ${r.version} was not added, and nothing was changed. You and the new version both changed the same lines in:\n${(r.files || []).map(f => `  ${f}`).join('\n')}\nSee “When the same lines were changed” in docs/update.md.`,
  }
  console.log(says[r.status])
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `status=${r.status}\nversion=${r.version || ''}\nfiles=${(r.files || []).join(', ')}\nback=${!!r.back}\n`)
  if (r.status === 'missing' || ['unsaved', 'unknown', 'clash'].includes(r.status) && !process.env.GITHUB_OUTPUT) process.exitCode = 1
}

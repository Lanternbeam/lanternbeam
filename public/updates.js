// What a newer release means for this copy. No network or page access, so it can be tested alone.
export const PROJECT = 'https://github.com/lanternbeam/lanternbeam'
export const isVersion = v => typeof v === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)
export function isNewer(a, b) {
  if (!isVersion(a) || !isVersion(b)) return false
  const x = a.split('.').map(Number), y = b.split('.').map(Number), at = x.findIndex((n, i) => n !== y[i])
  return at >= 0 && x[at] > y[at]
}
// For trying the notice: /?as=1.5.0 makes the page act as that version.
export const actsAs = (search, version) => { const as = new URLSearchParams(search).get('as'); return isVersion(as) ? as : version }

// The parts of the version log that are newer than this copy, newest first. A line becomes pieces of text, some with a link.
export function newsSince(log, mine, upTo) {
  const news = []; let now = null
  for (const line of String(log).split('\n')) {
    const head = line.match(/^## (\d+\.\d+\.\d+)(?:, (.+))?$/)
    if (head) { now = isNewer(head[1], mine) && !isNewer(head[1], upTo) ? { version: head[1], date: head[2] || '', lines: [] } : null; if (now) news.push(now) }
    else if (/^## /.test(line)) now = null
    else if (now && line.startsWith('- ')) now.lines.push(pieces(line.slice(2), upTo))
  }
  return news
}
function pieces(line, version) {
  const out = []; let from = 0
  for (const m of line.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    if (m.index > from) out.push({ text: plain(line.slice(from, m.index)) })
    // Only links into the project itself, or to a secure address.
    const url = /^https:\/\//.test(m[2]) ? m[2] : /^[a-z][\w./#-]*$/i.test(m[2]) ? `${PROJECT}/blob/v${version}/${m[2]}` : null
    out.push(url ? { text: m[1], url } : { text: m[1] }); from = m.index + m[0].length
  }
  if (from < line.length) out.push({ text: plain(line.slice(from)) })
  return out
}
const plain = s => s.replace(/\*\*|`/g, '')

// Every release, as GitHub's list of tags has it. Newest first.
export const byNumber = (a, b) => isNewer(a, b) ? -1 : isNewer(b, a) ? 1 : 0
// What choosing a version means for a copy: kind is major, minor, fix, same or older.
export function kindOf(to, mine) {
  if (to === mine) return 'same'
  if (!isNewer(to, mine)) return 'older'
  const x = to.split('.'), y = mine.split('.')
  return x[0] !== y[0] ? 'major' : x[1] !== y[1] ? 'minor' : 'fix'
}
export const KINDS = { major: 'big change, may need some setup', minor: 'new features', fix: 'fixes and small additions', same: 'what you have', older: 'older' }

// newest: the newest release, which needs no number typed in.
export const stepsTo = (to, mine, newest) => [
  `On GitHub, open your own copy of Lanternbeam. Press Actions, then Offer updates, then Run workflow.${to === newest ? '' : ` Under Version, type ${to}.`} Press the green Run workflow button and wait about a minute.`,
  `Open Pull requests and choose “${isNewer(mine, to) ? `Go back to Lanternbeam ${to}` : `Lanternbeam ${to} is available`}”. If it isn’t there, look under Issues, press Open the update, then Create pull request.`,
  'Press Merge pull request, then Confirm merge. Your page changes in a minute or two. Refresh it to see the new number.',
]
// The list of versions came with this one. What is older can't show it.
export const LISTED = '1.5.2'

// What someone pastes into an AI assistant that can work on their copy.
export const promptFor = (from, to) => `My Home Assistant page is my own copy of Lanternbeam (${PROJECT}). Please ${isNewer(from, to) ? 'take my copy back' : 'update my copy'} from version ${from} to version ${to}.

1. Work in my copy on GitHub, not in the public project. If you can't open my copy, tell me how to give you access, and stop there.
2. Read docs/update.md in my copy, and ${PROJECT}/releases. Tell me in plain words what ${isNewer(from, to) ? 'I would lose' : 'is new'}.
3. On a new branch, run "npm run update -- --to ${to}". It keeps my own changes and never touches public/custom. Don't copy files over by hand.
4. If it names files that clash, combine my changes in those files with version ${to} and keep what mine does.
5. Run "npm test". If a test fails, find out why. Don't skip or remove tests.
6. Open a pull request and show me what changes. Don't merge it or put anything online until I say yes.
7. After it is online, tell me how to undo it.

Never ask me for a password, a code or a token.`

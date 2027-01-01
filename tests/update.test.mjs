import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { newest, update } from '../scripts/update.mjs'

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
const put = (cwd, files) => { for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(cwd, name)), { recursive: true }); writeFileSync(join(cwd, name), text) } }
const save = (cwd, files, tag) => { put(cwd, files); git(cwd, 'add', '-A'); git(cwd, 'commit', '-qm', 'x'); if (tag) git(cwd, 'tag', tag) }
const lines = (...changed) => Array.from({ length: 20 }, (_, i) => changed.find(c => c[0] === i)?.[1] || `line ${i}`).join('\n') + '\n'
const pack = version => JSON.stringify({ version })

// A published project at 1.0.0, and someone's copy made from it with a history of its own, as GitHub's template and Cloudflare's button make them.
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'hb-')), source = join(root, 'source'), mine = join(root, 'mine'), first = { 'package.json': pack('1.0.0'), 'app.js': lines(), 'old.js': 'old\n', 'public/custom/custom.js': 'empty\n', '.github/workflows/test.yml': 'one\n' }
  t.after(() => rmSync(root, { recursive: true }))
  for (const dir of [source, mine]) { mkdirSync(dir); git(dir, 'init', '-qb', 'main'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'user.email', 't@example.com') }
  save(source, first, 'v1.0.0'); save(mine, first)
  return { source, mine, read: f => readFileSync(join(mine, f), 'utf8'), go: more => update({ cwd: mine, source, ...more }) }
}

test('a new version comes in and every change of your own stays', t => {
  const { source, mine, read, go } = setup(t)
  assert.equal(go().status, 'current')
  save(mine, { 'public/custom/custom.js': 'my tab\n', 'public/custom/photo.txt': 'mine\n', 'app.js': lines([18, 'my own line']), '.github/workflows/test.yml': 'mine\n' })
  git(source, 'rm', '-q', 'old.js'); save(source, { 'package.json': pack('1.1.0'), 'app.js': lines([2, 'new feature']), 'new.js': 'new\n', 'public/custom/custom.js': 'changed example\n', '.github/workflows/test.yml': 'two\n' }, 'v1.1.0')
  assert.deepEqual(go({ check: true }), { status: 'available', now: '1.0.0', version: '1.1.0' }); assert.equal(read('app.js'), lines([18, 'my own line']), 'looking changes nothing')
  assert.deepEqual(go(), { status: 'updated', now: '1.0.0', version: '1.1.0' })
  assert.equal(read('app.js'), lines([2, 'new feature'], [18, 'my own line'])); assert.equal(read('new.js'), 'new\n'); assert.throws(() => read('old.js'))
  assert.equal(read('public/custom/custom.js'), 'my tab\n'); assert.equal(read('public/custom/photo.txt'), 'mine\n'); assert.equal(read('.github/workflows/test.yml'), 'mine\n')
  assert.equal(git(mine, 'status', '--porcelain'), ''); assert.equal(go().status, 'current')
  save(source, { 'package.json': pack('1.2.0'), 'app.js': lines([2, 'new feature'], [5, 'another']) }, 'v1.2.0')
  assert.equal(go().status, 'updated'); assert.equal(read('app.js'), lines([2, 'new feature'], [5, 'another'], [18, 'my own line']), 'the next one works the same way')
  git(mine, 'revert', '--no-edit', 'HEAD'); assert.equal(read('app.js'), lines([2, 'new feature'], [18, 'my own line'])); assert.equal(go().status, 'updated', 'one that was undone can be taken again')
})

test('when the same lines were changed, nothing is touched and the files are named', t => {
  const { source, mine, read, go } = setup(t)
  save(mine, { 'app.js': lines([2, 'mine']) }); save(source, { 'package.json': pack('1.1.0'), 'app.js': lines([2, 'theirs']) }, 'v1.1.0')
  const before = git(mine, 'rev-parse', 'HEAD')
  assert.deepEqual(go(), { status: 'clash', now: '1.0.0', version: '1.1.0', files: ['app.js'] })
  assert.equal(git(mine, 'rev-parse', 'HEAD'), before); assert.equal(git(mine, 'status', '--porcelain'), ''); assert.equal(read('app.js'), lines([2, 'mine']))
})

test('changes that are not saved stop it, and previews lead on to the release', t => {
  const { source, mine, read, go } = setup(t)
  save(source, { 'app.js': lines([3, 'soon']) }); assert.equal(go().status, 'current', 'work that is not released is left alone')
  put(mine, { 'app.js': 'half done\n' }); assert.equal(go({ preview: true }).status, 'unsaved'); assert.equal(read('app.js'), 'half done\n'); git(mine, 'checkout', '-q', '.')
  assert.equal(go({ preview: true }).status, 'updated'); assert.equal(read('app.js'), lines([3, 'soon'])); assert.equal(go().status, 'current')
  save(source, { 'package.json': pack('1.1.0') }, 'v1.1.0'); assert.equal(go().status, 'updated')
})

test('a chosen version can be newer or older, and your own changes stay both ways', t => {
  const { source, mine, read, go } = setup(t)
  save(mine, { 'public/custom/custom.js': 'my tab\n', 'app.js': lines([18, 'my own line']) })
  save(source, { 'package.json': pack('1.1.0'), 'app.js': lines([2, 'one']), 'new.js': 'new\n' }, 'v1.1.0'); save(source, { 'package.json': pack('1.2.0'), 'app.js': lines([2, 'one'], [5, 'two']) }, 'v1.2.0')
  assert.deepEqual(go({ to: '1.1.0' }), { status: 'updated', now: '1.0.0', version: '1.1.0' }); assert.equal(read('app.js'), lines([2, 'one'], [18, 'my own line']), 'not the newest')
  assert.equal(go().version, '1.2.0'); save(mine, { 'app.js': lines([2, 'one'], [5, 'two'], [12, 'mine later'], [18, 'my own line']) })
  assert.deepEqual(go({ to: '1.0.0' }), { status: 'updated', now: '1.2.0', version: '1.0.0', back: true })
  assert.equal(read('app.js'), lines([12, 'mine later'], [18, 'my own line'])); assert.throws(() => read('new.js')); assert.equal(read('public/custom/custom.js'), 'my tab\n'); assert.match(git(mine, 'log', '-1', '--format=%s'), /Go back to Lanternbeam 1\.0\.0/)
  assert.equal(go({ to: '1.0.0' }).status, 'same'); for (const to of ['1.9.0', 'main', '--all', '']) if (to) assert.equal(go({ to }).status, 'missing', to)
  assert.deepEqual(go(), { status: 'updated', now: '1.0.0', version: '1.2.0' }); assert.equal(read('app.js'), lines([2, 'one'], [5, 'two'], [12, 'mine later'], [18, 'my own line'])); assert.equal(read('new.js'), 'new\n')
})

test('the newest release is found by number, not by spelling', () => { assert.equal(newest(['v1.9.0', 'v1.10.0', 'v1.2.9', 'v2.0.0-beta', 'main']), 'v1.10.0') })

import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'

// The page itself has no tests of its own, so at least a name used twice or a missing bracket is caught here.
test('every script on the page can be read', () => {
  const at = new URL('../public/', import.meta.url)
  for (const f of readdirSync(at).filter(f => f.endsWith('.js'))) { const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(new URL(f, at)), encoding: 'utf8' }); assert.equal(r.status, 0, `${f}: ${r.stderr}`) }
})

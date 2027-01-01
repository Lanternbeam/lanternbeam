import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { VERSION } from '../public/settings.js'

// The setup guide promises a workers.dev address. Without it a new copy would have no address at all.
test('a new copy gets a workers.dev address', () => assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /^\s*"workers_dev": true,/m))
// The page shows this number, so people look it up in the version log.
test('the version has its own part at the top of the version log', () => assert.equal(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').match(/^## ([\d.]+)/m)[1], VERSION))

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The setup guide promises a workers.dev address. Without it a new copy would have no address at all.
test('a new copy gets a workers.dev address', () => assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /^\s*"workers_dev": true,/m))

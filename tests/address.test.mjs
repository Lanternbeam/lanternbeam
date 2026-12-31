import test from 'node:test'
import assert from 'node:assert/strict'
import { homeAddress } from '../src/address.mjs'

test('takes a Nabu Casa address however it was pasted', () => {
  for (const v of ['https://abc123.ui.nabu.casa', 'https://abc123.ui.nabu.casa/', ' https://ABC123.ui.nabu.casa/lovelace/0?x=1 ', 'abc123.ui.nabu.casa', 'http://abc123.ui.nabu.casa', '"https://abc123.ui.nabu.casa"', 'HOME_ADDRESS=https://abc123.ui.nabu.casa'])
    assert.equal(homeAddress(v), 'https://abc123.ui.nabu.casa', v)
})
test('refuses every other address', () => {
  for (const v of [undefined, '', 'https://example.com', 'https://example.com/abc.ui.nabu.casa', 'https://abc.ui.nabu.casa.example.com', 'https://abc.ui.nabu.casa@example.com', 'https://a@b.ui.nabu.casa', 'https://x.abc.ui.nabu.casa', 'https://abc.ui.nabu.casa:8443', 'http://homeassistant.local:8123', 'https://abc.ui.nabu.casa\nhttps://example.com'])
    assert.equal(homeAddress(v), null, String(v))
})

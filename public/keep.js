// Something Home Assistant keeps with a person's own account, such as where their widgets are, so it is the same on each of their devices. Also someone who can only look may have it, because it changes nothing in the home.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function keeper(key, tidy) {
  let value = null, loaded = false, saving = false
  return {
    now: () => value,
    async open(conn, changed) {
      const got = v => { loaded = true; if (saving) return; const next = tidy(v?.value); if (same(next, value)) return; value = next; changed() }
      // Older versions of Home Assistant only answer once.
      try { await conn.subscribeMessage(got, { type: 'frontend/subscribe_user_data', key }) }
      catch { try { got(await conn.sendMessagePromise({ type: 'frontend/get_user_data', key })) } catch { /* the usual, and set() says so */ } }
    },
    // One change after another is saved in order, the newest last. Says 'not loaded' or 'not saved' when that went wrong; the old value is back then.
    async set(conn, next) {
      if (!loaded) return 'not loaded'
      let good = value; value = next; if (saving) return ''
      saving = true; let sent, trouble = ''
      try { do { sent = value; await conn.sendMessagePromise({ type: 'frontend/set_user_data', key, value: sent }); good = sent } while (sent !== value) } catch { value = good; trouble = 'not saved' }
      saving = false; return trouble
    },
  }
}

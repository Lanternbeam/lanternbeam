// The logo an administrator chose in Settings: how big it is kept, and what a browser remembers of it. No page access, so it is easy to test.
// Kept sharp for a screen with three dots to the pixel. A wide logo may be up to three times as wide as it is high.
export const HIGH = 144, WIDE = 432
const KEY = 'own-logo'

// A drawing (SVG) may not say how big it is. It is then taken as a square.
export function fitted(w, h, part = 1) {
  if (!(w > 0 && h > 0)) w = h = HIGH
  const size = Math.min(HIGH / h, WIDE / w) * part
  return [Math.max(1, Math.round(w * size)), Math.max(1, Math.round(h * size))]
}
const isLogo = v => v?.type === 'image/png' && typeof v.data === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(v.data)

// Remembered while someone is signed in, so the page doesn't open with the other logo first. Signing out forgets it, see auth.js.
export function rememberedLogo(store) {
  try { const v = JSON.parse(store.getItem(KEY)); return isLogo(v) ? { type: v.type, data: v.data } : null } catch { return null }
}
export function rememberLogo(store, logo) {
  try { if (isLogo(logo)) store.setItem(KEY, JSON.stringify(logo)); else store.removeItem(KEY) } catch { /* a browser may refuse to store anything */ }
}

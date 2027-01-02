import { tidyOwn } from '../public/ownwidgets.js'

// Checks what an administrator saves in the Settings tab. Gives back only what is known, or null when any of it is wrong.
const WALKS = [5, 10, 15, 20, 25, 30]
const MAPS = ['both', 'flat', '3d']
const OFF = ['bambu', 'sleep', 'solar', 'fridge']
const words = (v, most, least = 0) => typeof v === 'string' && v.trim().length >= least && v.length <= most && !/[\u0000-\u001f\u007f]/.test(v)
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const isDevice = v => /^[A-Za-z0-9_-]{1,64}$/.test(v), isSwitch = v => typeof v === 'string' && v.length <= 255 && /^switch\.[a-z0-9_]+$/.test(v)
const isMap = (v, most, value) => isObject(v) && Object.keys(v).length <= most && Object.entries(v).every(([k, x]) => isDevice(k) && value(x))
// Only web addresses, so a link can't run anything.
function isWeb(v) {
  if (!words(v, 300, 1)) return false
  try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password } catch { return false }
}

export function checked(v) {
  // A widget that isn't known is refused as a whole, so that none goes missing without a word.
  const shared = v?.widgets === undefined ? [] : Array.isArray(v.widgets) && (v.widgets.length ? tidyOwn(v.widgets, 'home') : [])
  const ok = isObject(v) && words(v.name, 40) && Array.isArray(v.links) && v.links.length <= 5 && v.links.every(l => isObject(l) && words(l.name, 30, 1) && isWeb(l.url))
    && Array.isArray(v.off) && v.off.every(x => OFF.includes(x)) && isMap(v.plugs, 50, x => x === '' || isSwitch(x)) && (v.fridge === '' || isSwitch(v.fridge)) && isMap(v.right, 20, x => words(x, 80, 1))
    // A page that was opened before these choices existed doesn't send them.
    && (v.walk === undefined || WALKS.includes(v.walk)) && (v.maps === undefined || MAPS.includes(v.maps))
    && shared && shared.length === (v.widgets || []).length && (v.doors === undefined || isObject(v.doors) && Object.keys(v.doors).length <= 100 && Object.entries(v.doors).every(([k, x]) => /^binary_sensor\.[a-z0-9_]{1,240}$/.test(k) && typeof x === 'string' && /^[A-Za-z0-9_-]{0,255}$/.test(x)))
  return ok ? { name: v.name.trim(), links: v.links.map(l => ({ name: l.name.trim(), url: new URL(l.url).href })), off: [...new Set(v.off)], plugs: { ...v.plugs }, fridge: v.fridge, right: { ...v.right }, walk: v.walk ?? 30, doors: { ...v.doors }, maps: v.maps ?? 'both', widgets: shared } : null
}

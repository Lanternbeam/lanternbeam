// Shows the logo in the top left corner of every look, and lets an administrator choose it in Settings. Without one, logo.svg of the custom folder stays.
// `ui` is what a page lends: el, btn (its class for buttons), auth, notice and build (draws the page again).
import { sitePost } from '/auth.js'
import { fitted, rememberedLogo, rememberLogo } from '/logo.js'

const USUAL = '/custom/logo.svg'
// undefined until it is known, null without one.
let logo, address = USUAL, busy = false

function take(next) {
  logo = next; if (address !== USUAL) URL.revokeObjectURL(address)
  address = next ? URL.createObjectURL(new Blob([Uint8Array.from(atob(next.data), c => c.charCodeAt(0))], { type: next.type })) : USUAL
  showLogo()
}
// A page that was drawn again calls this too.
export function showLogo() { for (const img of document.querySelectorAll('.mark img, .brand img, .logo-now')) { if (img.getAttribute('src') !== address) img.src = address; img.classList.toggle('own', address !== USUAL); if (img.alt === 'Lanternbeam' || img.alt === 'Home') img.alt = address === USUAL ? 'Lanternbeam' : 'Home' } }

// What this browser remembers shows at once. Then the page asks for the newest.
export function openLogo() { const known = rememberedLogo(localStorage); if (known) { take(known); logo = undefined } }
export async function loadLogo(auth) {
  try { const { logo: now } = await sitePost(auth, '/logo/read', {}); if (busy) return; take(now); rememberLogo(localStorage, now) } catch { /* the last known one stays */ }
}

// Draws the picture small, as a PNG, which keeps what is see-through. null when it can't be read.
async function readLogo(file) {
  const image = new Image(), url = URL.createObjectURL(file)
  try {
    image.src = url; await image.decode()
    for (const part of [1, .7, .5]) {
      const sheet = document.createElement('canvas'); [sheet.width, sheet.height] = fitted(image.naturalWidth, image.naturalHeight, part)
      const pen = sheet.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(image, 0, 0, sheet.width, sheet.height)
      const data = sheet.toDataURL('image/png').split(',')[1]; if (data && data.length <= 400000) return { type: 'image/png', data }
    }
  } catch { /* said by the one who asked */ } finally { URL.revokeObjectURL(url) }
  return null
}

export const logoState = () => logo ? 'Your own picture' : logo === null ? 'The standard one' : ''
export function logoSettings(ui) {
  const { el } = ui
  async function keep(next) {
    try { await sitePost(ui.auth(), '/logo/save', { logo: next }); take(next); rememberLogo(localStorage, next) } catch { ui.notice('The logo was not saved. Try again.') }
  }
  const once = async work => { if (busy) return; busy = true; document.getElementById('notice').hidden = true; try { await work() } finally { busy = false } ui.build(); document.getElementById('logo-pick')?.focus() }
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const [f] = file.files; file.value = ''; if (f) once(async () => {
    const read = await readLogo(f)
    if (read) await keep(read); else ui.notice('That file could not be read as a picture. Use a PNG, JPEG or SVG.')
  }) } })
  const now = el('img', { className: 'logo-now', src: address, alt: 'The logo now' }); now.classList.toggle('own', address !== USUAL)
  return [el('div', { className: 'logo-set' }, now, el('button', { type: 'button', id: 'logo-pick', className: ui.btn, textContent: 'Choose a picture', onclick: () => file.click() }), file,
    logo ? el('button', { type: 'button', className: ui.btn, textContent: 'Use the standard logo', onclick: () => once(() => keep(null)) }) : null)]
}
export const aboutLogo = 'Shown in the top left corner, in every look and for everyone who signs in here. A PNG, JPEG or SVG works. One with a see-through background looks best.'

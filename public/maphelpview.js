// The i button that explains how to make a map, in every look. The words are in maphelp.js.
// `ui` is what a page lends: el, btn (its class for buttons), rooms() (see roomsFor in maphelp.js) and,
// where a page differs, `notes`: a sentence of its own for 'map' or 'map3d'.
import { CLAUDE_STEPS, LOAD_STEPS, PHOTO_TIPS, PLAN_STEPS, promptFor3d, TROUBLE } from './maphelp.js'
import { PROJECT } from './updates.js'

const ABOUT = { map: 'How to make a floor plan map', map3d: 'How to make a 3D map' }
export const mapHelp = (ui, which) => ui.el('button', { type: 'button', className: 'update-info', 'aria-label': ABOUT[which], 'aria-haspopup': 'dialog', title: ABOUT[which], onclick: () => showHelp(ui, which) }, 'i')

export function showHelp({ el, btn, rooms, notes = {} }, which) {
  const h3 = words => el('h3', { textContent: words }), p = words => el('p', { textContent: words }), steps = (kind, list) => el(kind, {}, ...list.map(s => el('li', { textContent: s })))
  const guide = el('p', {}, el('a', { href: `${PROJECT}/blob/main/docs/${which === 'map' ? 'map' : '3d-map'}.md`, target: '_blank', rel: 'noreferrer', textContent: 'The whole guide, with pictures' }))
  const plan = () => [p('Your own floor plans with your devices on them. A computer is easier than a phone for this.'), steps('ol', PLAN_STEPS), p('The pictures are kept with this page’s settings. Only people who sign in here can see them.')]
  function solid() {
    const said = el('span', { className: 'update-said', role: 'status' }), prompt = el('textarea', { readOnly: true, rows: 9, 'aria-label': 'Text for Claude' }), all = rooms(), fill = () => { prompt.value = promptFor3d(all, devices.checked); said.textContent = '' }
    const devices = el('input', { type: 'checkbox', checked: true, onchange: () => fill() }); fill()
    const copy = el('button', { type: 'button', className: `${btn} go`, textContent: 'Copy the text', onclick: async () => {
      try { await navigator.clipboard.writeText(prompt.value); said.textContent = 'Copied.' }
      catch { prompt.focus(); prompt.select(); said.textContent = 'The text is selected. Copy it from there.' }
    } })
    return [p('Your home from above, with furniture and devices. Claude makes it from your photos as a file, and you load the file here. You can do a few rooms now and add the others later.'),
      h3('1. Take the photos'), steps('ul', PHOTO_TIPS), h3('2. Let Claude make the file'), steps('ol', CLAUDE_STEPS),
      el('label', { className: 'help-check' }, devices, el('span', { textContent: 'With the names of my devices, so Claude can place the ones it sees' })), prompt, el('div', { className: 'update-copy' }, copy, said),
      p('The text holds the names of your rooms. What you give to Claude, photos too, becomes part of that chat.'),
      h3('3. Load it and place your devices'), steps('ol', LOAD_STEPS), h3('If something is wrong'), el('ul', {}, ...TROUBLE.map(([what, how]) => el('li', {}, el('b', { textContent: `${what}. ` }), how)))]
  }
  const box = el('dialog', { className: 'update', 'aria-labelledby': 'help-title', onclose: () => box.remove() },
    el('div', { className: 'update-top' }, el('h2', { id: 'help-title', textContent: ABOUT[which] }), el('button', { type: 'button', className: btn, textContent: 'Close', onclick: () => box.close() })), ...notes[which] ? [p(notes[which])] : [], ...which === 'map' ? plan() : solid(), guide)
  document.body.append(box); box.showModal(); box.scrollTop = 0
}

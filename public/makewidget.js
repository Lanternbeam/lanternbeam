// The box in Settings that makes a widget with Claude: a text to copy, and a place to paste the answer. What a widget may hold is in ownwidgets.js.
// `ui` is what a page lends: el, things() (see thingsFor in ownwidgets.js), known(id) and add(widget, id), which keeps it and gives '' or what went wrong.
import { promptForWidget, readPasted } from './ownwidgets.js'
import { PROJECT } from './updates.js'

export function makeWidget({ el, things, known, add }, now = null) {
  const h3 = words => el('h3', { textContent: words }), p = words => el('p', { textContent: words }), all = things()
  const said = el('span', { className: 'update-said', role: 'status' }), prompt = el('textarea', { readOnly: true, rows: 6, 'aria-label': 'Text for Claude' }), fill = () => { prompt.value = promptForWidget(wish.value, all, now); said.textContent = '' }
  const wish = el('textarea', { rows: 3, maxLength: 1000, 'aria-label': now ? 'What should change' : 'What the widget should show', placeholder: now ? 'Add the garage door, and make it smaller' : 'The washer and the dryer, with how much power they use today', oninput: () => fill() })
  const copy = el('button', { type: 'button', className: 'btn go', textContent: 'Copy the text', onclick: async () => {
    try { await navigator.clipboard.writeText(prompt.value); said.textContent = 'Copied.' }
    catch { prompt.focus(); prompt.select(); said.textContent = 'The text is selected. Copy it from there.' }
  } })
  const answer = el('textarea', { rows: 5, 'aria-label': 'Claude’s answer', placeholder: '{ "lanternbeam": "widget", …', autocapitalize: 'none', spellcheck: false }), wrong = el('p', { className: 'too-long', role: 'alert', hidden: true }), tell = words => { wrong.textContent = words; wrong.hidden = !words; if (words) wrong.scrollIntoView({ block: 'nearest' }) }
  const take = el('button', { type: 'button', className: 'btn go', textContent: now ? 'Save the change' : 'Add the widget', onclick: async () => {
    const got = readPasted(answer.value); if (typeof got === 'string') return tell(got)
    // A wrong id is easy to miss, so it is named here instead of leaving an empty line on the dashboard.
    const gone = got.parts.filter(x => x.id && !known(x.id)).map(x => x.id); if (gone.length) return tell(`Your home has no ${gone.join(' and no ')}. Ask Claude to use the ids from your list.`)
    take.disabled = true; const trouble = await add(got, now?.id); take.disabled = false; if (trouble) return tell(trouble); box.close()
  } })
  fill()
  const box = el('dialog', { className: 'update', 'aria-labelledby': 'make-title', onclose: () => box.remove() },
    el('div', { className: 'update-top' }, el('h2', { id: 'make-title', textContent: now ? `Change ${now.name}` : 'Make a widget with Claude' }), el('button', { type: 'button', className: 'btn', textContent: 'Close', onclick: () => box.close() })),
    h3(now ? '1. Say what should change' : '1. Say what it should show'), wish,
    h3('2. Give this text to Claude'), prompt, el('div', { className: 'update-copy' }, copy, said, el('a', { href: 'https://claude.ai/new', target: '_blank', rel: 'noreferrer', textContent: 'Open Claude' })),
    p('The text holds the names of your rooms and devices, but not what they report. What you paste into Claude becomes part of that chat.'),
    h3('3. Paste Claude’s answer'), answer, wrong, take,
    el('p', {}, 'A widget like this only shows and controls your devices. For anything else, Claude can write one in the custom folder of your copy. ', el('a', { href: `${PROJECT}/blob/main/docs/customize.md`, target: '_blank', rel: 'noreferrer', textContent: 'How that works' })))
  document.body.append(box); box.showModal(); box.scrollTop = 0
}

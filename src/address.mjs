// People paste the address in many shapes: with a slash or a page after it, without https://, in quotes. Only a Nabu Casa address is ever accepted, and only its name is kept.
export const homeAddress = v => {
  const id = String(v ?? '').trim().replace(/^HOME_ADDRESS\s*=\s*/i, '').replace(/^["'<]+|["'>]+$/g, '').trim().match(/^(?:https?:\/\/)?([a-z0-9-]+)\.ui\.nabu\.casa(?:[/?#]\S*)?$/i)?.[1]
  return id ? `https://${id.toLowerCase()}.ui.nabu.casa` : null
}

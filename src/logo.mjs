// Checks the logo an administrator chose. The page has already drawn the picture again as a small PNG, so nothing else is taken: no SVG, which could hold a script.
export const MOST_LOGO = 400000
export const checkedLogo = v => !!v && typeof v === 'object' && v.type === 'image/png' && typeof v.data === 'string' && v.data.length <= MOST_LOGO && v.data.startsWith('iVBORw0KGgo') && /^[A-Za-z0-9+/]+={0,2}$/.test(v.data) ? { type: v.type, data: v.data } : null

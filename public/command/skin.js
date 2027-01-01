// JARVIS and Wizard are one page in two skins. The page's <html data-look> says which. Put what only looks different in a skin, so that both can always do the same.
export const skin = (await import(document.documentElement.dataset.look === 'wizard' ? '/wizard/skin.js' : '/command/jarvis.js')).default

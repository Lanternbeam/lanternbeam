// Lanternbeam, JARVIS, Wizard and Galaxy are one page in four skins. The page's <html data-look> says which. Put what only looks different in a skin, so that all can always do the same.
export const skin = (await import({ original: '/lantern/skin.js', wizard: '/wizard/skin.js', galaxy: '/galaxy/skin.js' }[document.documentElement.dataset.look] || '/command/jarvis.js')).default

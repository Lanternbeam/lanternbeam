// JARVIS, Wizard and Galaxy are one page in three skins. The page's <html data-look> says which. Put what only looks different in a skin, so that all can always do the same.
export const skin = (await import({ wizard: '/wizard/skin.js', galaxy: '/galaxy/skin.js' }[document.documentElement.dataset.look] || '/command/jarvis.js')).default

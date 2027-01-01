// Runs before anything is drawn, so that the Empire never flashes up as the Rebels.
try { if (JSON.parse(localStorage.getItem('command-choices') || '{}').side === 'bastion') document.documentElement.dataset.side = 'bastion' } catch { /* the Rebels it is */ }

// Tells stay.css where a page's title and Close button have to stop. On a wide screen only the middle of the page scrolls, so that is at its top. On a phone the whole page scrolls, the bar above stays with it, and they stop right below that.
export const stopAt = (position, height) => position === 'sticky' ? { scrolls: 'page', under: `${Math.floor(height)}px` } : { scrolls: 'middle', under: '0px' }
export function keepTitles(bar) {
  const root = document.documentElement, set = () => { const { scrolls, under } = stopAt(getComputedStyle(bar).position, bar.getBoundingClientRect().height); root.dataset.scrolls = scrolls; root.style.setProperty('--under-top', under) }
  const watch = new ResizeObserver(() => { if (bar.isConnected) set(); else { watch.disconnect(); removeEventListener('resize', set) } }); watch.observe(bar); addEventListener('resize', set); set()
}

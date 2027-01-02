// The two beams of the lamp, back to back, as someone looking at the lighthouse from the sea sees them while it turns. No page access, so it can be tested alone.
// way: to the right (1) or left (-1). long: how much of its length shows. light: how bright it is. flash: how nearly it shines at you.
export const beams = angle => [angle, angle + Math.PI].map(a => { const side = Math.cos(a), ahead = Math.sin(a); return { way: side < 0 ? -1 : 1, long: Math.abs(side), light: Math.abs(side) ** .6 * (ahead < 0 ? .7 : 1), flash: Math.max(0, ahead) ** 14 } })

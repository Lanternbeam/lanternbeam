// Turns a picture of a floor into lines of light: white where something is drawn, clear where there is only paper. No page access, so it can be tested alone.
// It compares every dot with the paper, so black on white, brown on parchment and white on blue all work.

// `data` holds red, green, blue and alpha of each dot. Gives back the new dots and `box`, the part of the picture that has a drawing, or null without one.
export function linesOf(data, wide, high) {
  const count = new Uint32Array(64), sums = new Float64Array(64 * 3), tone = i => (data[i] * 3 + data[i + 1] * 6 + data[i + 2]) / 2560 * 64 | 0
  for (let i = 0; i < data.length; i += 4) { const t = tone(i); count[t]++; for (let c = 0; c < 3; c++) sums[t * 3 + c] += data[i + c] }
  // The paper is the most common tone.
  const most = count.indexOf(Math.max(...count)), paper = [0, 1, 2].map(c => sums[most * 3 + c] / count[most])
  const far = new Uint8Array(wide * high), spread = new Uint32Array(256)
  for (let n = 0, i = 0; n < far.length; n++, i += 4) spread[far[n] = Math.max(Math.abs(data[i] - paper[0]), Math.abs(data[i + 1] - paper[1]), Math.abs(data[i + 2] - paper[2]))]++
  // Gray ink shines as much as black ink. What differs little from the paper is its texture.
  let full = 255; for (let left = far.length * .005; full > 70 && (left -= spread[full]) > 0; full--); full = Math.min(full, 190)
  const low = Math.max(18, full * .2), dots = new Uint8ClampedArray(data.length), across = new Uint32Array(wide), down = new Uint32Array(high)
  for (let n = 0; n < far.length; n++) {
    const shine = Math.max(0, Math.min(1, (far[n] - low) / (full - low))); dots.set([255, 255, 255, shine * 255], n * 4)
    if (shine > .4) { across[n % wide]++; down[n / wide | 0]++ }
  }
  // A speck or two in a row is dust, not a drawing.
  const ends = (list, enough) => [list.findIndex(v => v > enough), list.findLastIndex(v => v > enough)], [x, right] = ends(across, high * .004), [y, bottom] = ends(down, wide * .004)
  return { dots, box: x < 0 || y < 0 ? null : [x / wide, y / high, (right + 1 - x) / wide, (bottom + 1 - y) / high] }
}

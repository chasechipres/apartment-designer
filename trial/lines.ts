// Finds the walls in a picture of a plan, with no AI: a side of a room is where a long straight line starts.
import type { Grey } from './flat.ts';
export type Box = [left: number, top: number, right: number, bottom: number];

/** Dark lines as 1, letters and small symbols left out. Each spot is judged against its surroundings, so a shadow doesn't count. */
export function lines({ data, width: w, height: h }: Grey): Grey {
  const sum = new Float64Array((w + 1) * (h + 1)), r = Math.round(Math.max(w, h) / 14), dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += data[y * w + x]!; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + row; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - r), b = Math.min(w, x + r), c = Math.max(0, y - r), d = Math.min(h, y + r);
    const mean = (sum[d * (w + 1) + b]! - sum[c * (w + 1) + b]! - sum[d * (w + 1) + a]! + sum[c * (w + 1) + a]!) / ((b - a) * (d - c));
    if (data[y * w + x]! < mean * .8) dark[y * w + x] = 1;
  }
  const small = Math.max(w, h) * .045, seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!dark[s] || seen[s]) continue;
    const all = [s]; seen[s] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let i = 0; i < all.length; i++) {
      const p = all[i]!, x = p % w, y = (p - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy, q = v * w + u; if (u >= 0 && v >= 0 && u < w && v < h && dark[q] && !seen[q]) { seen[q] = 1; all.push(q); } }
    }
    if (x1 - x0 < small && y1 - y0 < small) for (const p of all) dark[p] = 0;
  }
  return { data: dark, width: w, height: h };
}
/** How much of a line along one side is dark, from 0 to 1. The ends don't count: that's where other walls meet it. */
function share({ data, width, height }: Grey, b: Box, side: number, at: number): number {
  const up = side % 2 === 0, lo = up ? b[1] : b[0], hi = up ? b[3] : b[2], cut = (hi - lo) * .06; let n = 0, all = 0;
  if (at < 0 || at >= (up ? width : height)) return 1;
  for (let i = Math.round(lo + cut); i <= hi - cut; i++) { all++; n += data[up ? i * width + at : at * width + i] ?? 0; }
  return all ? n / all : 0;
}
/** Moves each side of a roughly right box to the line next to it. */
export function snap(p: Grey, box: Box): Box {
  const reach = Math.round(Math.max(p.width, p.height) * .012), out = [...box] as Box;
  for (let s = 0; s < 4; s++) {
    const way = s < 2 ? -1 : 1, at = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.round(box[s]!) + way * (i - reach)), f = at.map(a => share(p, box, s, a)), most = Math.max(...f);
    if (most > .3) out[s] = at[f.findIndex(v => v >= most * .6)]!;
  }
  return out;
}
/** The room round a spot someone taps: it grows until a line stops it on every side. */
export function grow(p: Grey, x: number, y: number): Box {
  const r = Math.max(p.width, p.height) * .02, b: Box = [Math.round(x - r), Math.round(y - r), Math.round(x + r), Math.round(y + r)];
  for (let moved = true; moved;) { moved = false; for (let s = 0; s < 4; s++) { const next = b[s]! + (s < 2 ? -1 : 1); if (share(p, b, s, next) < .45) { b[s] = next; moved = true; } } }
  return b;
}

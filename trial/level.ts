// Turns a crooked picture upright: the right angle is the one where the dark lines pile up in the fewest rows and columns.
import type { Grey } from './flat.ts';
export function tilt(p: Grey): number {
  const pts: number[] = []; for (let y = 1; y < p.height - 1; y++) for (let x = 1; x < p.width - 1; x++) { const i = y * p.width + x; if (p.data[i] && !(p.data[i - 1] && p.data[i + 1] && p.data[i - p.width] && p.data[i + p.width])) pts.push(x, y); } // only the edges of thick walls
  const size = Math.ceil(Math.hypot(p.width, p.height)), score = (deg: number) => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), rows = new Float64Array(3 * size), cols = new Float64Array(3 * size);
    for (let i = 0; i < pts.length; i += 2) { const x = pts[i]!, y = pts[i + 1]!; rows[Math.round(-x * s + y * c) + size]!++; cols[Math.round(x * c + y * s) + size]!++; }
    let n = 0; for (let i = 0; i < rows.length; i++) n += rows[i]! ** 2 + cols[i]! ** 2; return n;
  };
  const best = (from: number, to: number, step: number) => { let a = from, m = -1; for (let d = from; d <= to; d += step) { const v = score(d); if (v > m) { m = v; a = d; } } return a; };
  const rough = best(-45, 44, 1); return best(rough - 1, rough + 1, .1);
}

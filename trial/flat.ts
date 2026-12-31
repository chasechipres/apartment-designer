// Straightens a photo of a plan: four corners in the photo become a flat picture.
export interface Grey { data: Uint8Array | Uint8ClampedArray; width: number; height: number }
type P = readonly [number, number];
/** The 3 by 3 map that takes four points to four others. */
export function homography(from: readonly P[], to: readonly P[]): number[] {
  const m = from.flatMap(([x, y], i) => { const [u, v] = to[i]!; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; });
  for (let c = 0; c < 8; c++) {
    let best = c; for (let r = c + 1; r < 8; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[best]![c]!)) best = r;
    [m[c], m[best]] = [m[best]!, m[c]!];
    if (Math.abs(m[c]![c]!) < 1e-12) throw new Error('Mark four different corners');
    for (let r = 0; r < 8; r++) if (r !== c) { const f = m[r]![c]! / m[c]![c]!; for (let k = c; k < 9; k++) m[r]![k] = m[r]![k]! - f * m[c]![k]!; }
  }
  return [...m.map((row, i) => row[8]! / row[i]!), 1];
}
export function apply(h: number[], x: number, y: number): [number, number] { const w = h[6]! * x + h[7]! * y + h[8]!; return [(h[0]! * x + h[1]! * y + h[2]!) / w, (h[3]! * x + h[4]! * y + h[5]!) / w]; }
/** `back` maps a spot in the new picture to the old one. */
export function warp(p: Grey, back: number[], width: number, height: number, empty = 255): Grey {
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [u, v] = apply(back, x, y), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * p.width + i;
    data[y * width + x] = i < 0 || j < 0 || i >= p.width - 1 || j >= p.height - 1 ? empty : (p.data[k]! * (1 - a) + p.data[k + 1]! * a) * (1 - b) + (p.data[k + p.width]! * (1 - a) + p.data[k + p.width + 1]! * a) * b;
  }
  return { data, width, height };
}

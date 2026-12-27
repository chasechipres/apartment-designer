// Repeatable random numbers and noise, so the same apartment always builds the same way, in the browser and in the light bake.
export function random(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (a: number, period: number) => ((a % period) + period) % period;

/** Value noise from 0 to 1. With periods it tiles, for textures. */
export function noise(x: number, y: number, px = 1e9, py = 1e9): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (a: number, b: number) => hash(wrap(a, px), wrap(b, py));
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
/** Several sizes of noise added up. */
export function fbm(x: number, y: number, octaves = 4, px = 1e9, py = 1e9): number {
  let sum = 0, amp = .5, total = 0;
  for (let i = 0; i < octaves; i++) { sum += amp * noise(x, y, px, py); total += amp; x *= 2; y *= 2; px *= 2; py *= 2; amp *= .5; }
  return sum / total;
}
export { hash };

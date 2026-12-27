// One of the workers that furnish and light a new plan in the browser. The page sends each one its share and passes the results round.
import { decorate, partsOf, type Home } from '../scene/home.ts';
import type { Apartment } from '../plan/types.ts';
import type { StyleId } from '../scene/styles.ts';
import { AFTERNOON, Bake, cornersOf, grids, tables } from './bake.ts';

export type Ask = { do: 'decorate'; apartment: Apartment } | { do: 'start'; home: Home; styles: StyleId[] } | { do: 'direct'; ranges: [number, number][]; across: number } | { do: 'gather'; ranges: [number, number][]; rays: number; pass: number }
  | { do: 'touch'; home: Home; style: StyleId; lit: Float32Array; which: Uint32Array; share: [number, number] } | { do: 'take'; sun?: Float32Array; window?: Float32Array; next?: Float32Array; bad?: Uint8Array } | { do: 'finish' };
let bake: Bake, all: ReturnType<typeof tables>, styles: StyleId[], flat: Uint8Array;
const pick = (from: Float32Array, ranges: [number, number][], per: number, blocks = 1) => { // only this worker's share, so little is copied
  const size = ranges.reduce((n, [a, b]) => n + b - a, 0) * per, corners = from.length / per / blocks, out = new Float32Array(size * blocks);
  let o = 0;
  for (let s = 0; s < blocks; s++) for (const [a, b] of ranges) { out.set(from.subarray((s * corners + a) * per, (s * corners + b) * per), o); o += (b - a) * per; }
  return out;
};
const reply = (m: unknown, move: ArrayBufferLike[] = []) => (self as unknown as { postMessage(m: unknown, move: ArrayBufferLike[]): void }).postMessage(m, move);

self.onmessage = (e: MessageEvent<Ask>) => {
  const m = e.data;
  switch (m.do) {
    case 'decorate': reply(decorate(m.apartment)); break;
    case 'start': {
      const parts = partsOf(m.home), corners = cornersOf(parts);
      styles = m.styles; all = tables(corners, styles.length); flat = grids(parts); bake = new Bake(m.home.apartment, parts, styles, AFTERNOON, all);
      reply(corners); break;
    }
    case 'direct': {
      for (const [a, b] of m.ranges) bake.direct(a, b, m.across);
      const sun = pick(new Float32Array(all.sun), m.ranges, 1), window = pick(new Float32Array(all.window), m.ranges, 3);
      reply({ sun, window }, [sun.buffer, window.buffer]); break;
    }
    case 'gather': {
      for (const [a, b] of m.ranges) bake.gather(a, b, m.rays, m.pass);
      const next = pick(new Float32Array(all.next), m.ranges, 3, styles.length), bad = Uint8Array.from(m.ranges.flatMap(([a, b]) => [...new Uint8Array(all.bad).subarray(a, b)]));
      reply({ next, bad }, [next.buffer, bad.buffer]); break;
    }
    case 'touch': {
      const parts = partsOf(m.home), out = new Bake(m.home.apartment, parts, [m.style], AFTERNOON, tables(cornersOf(parts), 1)).touch(m.lit, m.which, m.share);
      reply(out, [out.buffer]); break;
    }
    case 'take':
      if (m.sun) new Float32Array(all.sun).set(m.sun);
      if (m.window) new Float32Array(all.window).set(m.window);
      if (m.bad) new Uint8Array(all.bad).set(m.bad);
      if (m.next) { new Float32Array(all.next).set(m.next); bake.settle(); }
      reply(null); break;
    case 'finish': bake.smooth(flat, 4); reply(Object.fromEntries(styles.map((s, i) => [s, bake.pack(i)]))); break;
  }
};

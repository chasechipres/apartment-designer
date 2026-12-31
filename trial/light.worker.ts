// Rough light for a whole apartment, away from the page so it stays usable.
import { AFTERNOON, Bake, cornersOf, grids, tables, unpack } from '../src/light/bake.ts';
import { build } from '../src/scene/apartment.ts';
import type { Home } from './old/home.ts';
self.onmessage = (e: MessageEvent<Home>) => {
  const h = e.data, parts = build(h.apartment, h.layout, h.pictures, h.curtains), n = cornersOf(parts), bake = new Bake(h.apartment, parts, ['japandi'], AFTERNOON, tables(n, 1));
  bake.direct(0, n, 3); for (const [i, rays] of [10, 16].entries()) { bake.gather(0, n, rays, i + 1); bake.settle(); }
  bake.smooth(grids(parts), 3); const light = unpack(bake.pack(0)); (self as unknown as { postMessage(m: unknown, move: ArrayBufferLike[]): void }).postMessage(light, [light.buffer]);
};

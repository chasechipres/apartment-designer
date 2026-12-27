// Measures light in the background, so the page stays usable.
import type { Home } from '../scene/home.ts';
import { partsOf } from '../scene/home.ts';
import type { StyleId } from '../scene/styles.ts';
import { AFTERNOON, Bake, cornersOf, tables } from './bake.ts';

export interface Ask { home: Home; style: StyleId; lit: Float32Array; which: Uint32Array; share: [number, number] }
self.onmessage = (e: MessageEvent<Ask>) => {
  const { home, style, lit, which, share } = e.data, parts = partsOf(home), out = new Bake(home.apartment, parts, [style], AFTERNOON, tables(cornersOf(parts), 1)).touch(lit, which, share);
  (self as unknown as { postMessage(m: unknown, move: ArrayBufferLike[]): void }).postMessage(out, [out.buffer]);
};

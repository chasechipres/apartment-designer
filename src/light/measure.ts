// Light for a room where a piece changed, on a few workers.
import type { Home } from '../scene/home.ts';
import type { Style, StyleId } from '../scene/styles.ts';
import type { Ask } from './worker.ts';
import LightWorker from './worker.ts?worker&inline';

export class Measure {
  private readonly workers: Worker[] = [];
  stop() { for (const w of this.workers) w.terminate(); }
  /** Light for the corners in `which`. `lit` is what all corners have now. Never answers once stopped. */
  async touch(home: Home, style: StyleId, instead: Partial<Style['paint']>, lit: Float32Array, which: Uint32Array): Promise<Float32Array> {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), out = new Float32Array(which.length * 3);
    const got = await Promise.all(Array.from({ length: n }, (_, k) => new Promise<Float32Array>((done, fail) => {
      const w = new LightWorker(), ask: Ask = { home, style, instead, lit, which, share: [k, n] };
      this.workers.push(w); w.onmessage = e => done(e.data as Float32Array); w.onerror = e => fail(new Error(e.message)); w.postMessage(ask);
    })));
    got.forEach((g, k) => { for (let i = k, o = 0; i < which.length; i += n) for (let c = 0; c < 3; c++) out[i * 3 + c] = g[o++]!; });
    return out;
  }
}

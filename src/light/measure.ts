// Furnishes and lights a plan in the background, on a few workers, while the page stays usable.
import type { Apartment } from '../plan/types.ts';
import type { Home } from '../scene/home.ts';
import type { StyleId } from '../scene/styles.ts';
import type { Ask } from './worker.ts';
import LightWorker from './worker.ts?worker&inline';

const BLOCK = 800; // corners handed out at a time, in turn, so every worker gets some of each room
export class Measure {
  private readonly workers: Worker[] = []; private stopped = false;
  private ask<T>(w: Worker, m: Ask): Promise<T> {
    return new Promise((done, fail) => { if (this.stopped) return; w.onmessage = e => done(e.data as T); w.onerror = e => fail(new Error(e.message || 'The light couldn’t be measured')); w.postMessage(m); });
  }
  private worker(i: number) { return this.workers[i] ??= new LightWorker(); }
  stop() { this.stopped = true; for (const w of this.workers) w.terminate(); }

  decorate(apartment: Apartment): Promise<Home> { return this.ask(this.worker(0), { do: 'decorate', apartment }); }
  /** Light for some corners of a room that is lit already, after a piece changed. */
  async touch(home: Home, style: StyleId, lit: Float32Array, which: Uint32Array): Promise<Float32Array> {
    const n = this.size(), got = await Promise.all(Array.from({ length: n }, (_, k) => this.ask<Float32Array>(this.worker(k), { do: 'touch', home, style, lit, which, share: [k, n] }))), out = new Float32Array(which.length * 3);
    got.forEach((g, k) => { for (let i = k, o = 0; i < which.length; i += n) for (let c = 0; c < 3; c++) out[i * 3 + c] = g[o++]!; });
    return out;
  }
  private size() { return Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); }
  /** Says how far along it is, from 0 to 1. */
  async light(home: Home, styles: StyleId[], progress: (share: number) => void): Promise<Record<StyleId, Uint8Array>> {
    const n = this.size(), team = Array.from({ length: n }, (_, i) => this.worker(i));
    const corners = (await Promise.all(team.map(w => this.ask<number>(w, { do: 'start', home, styles }))))[0]!, shares = team.map((_, k) => { const out: [number, number][] = []; for (let a = k * BLOCK; a < corners; a += n * BLOCK) out.push([a, Math.min(corners, a + BLOCK)]); return out; });
    const passes = [16, 20, 72], cost = [30, ...passes], whole = cost.reduce((a, b) => a + b), join = (parts: Float32Array[], per: number, blocks = 1) => {
      const all = new Float32Array(corners * per * blocks);
      parts.forEach((p, k) => { let o = 0; for (let s = 0; s < blocks; s++) for (const [a, b] of shares[k]!) { all.set(p.subarray(o, o + (b - a) * per), (s * corners + a) * per); o += (b - a) * per; } });
      return all;
    };
    let done = 0;
    const step = (c: number) => { done += c; progress(done / whole); };
    const first = await Promise.all(team.map((w, k) => this.ask<{ sun: Float32Array; window: Float32Array }>(w, { do: 'direct', ranges: shares[k]!, across: 4 })));
    const sun = join(first.map(f => f.sun), 1), window = join(first.map(f => f.window), 3);
    await Promise.all(team.map(w => this.ask(w, { do: 'take', sun, window }))); step(cost[0]!);
    for (const [i, rays] of passes.entries()) {
      const got = await Promise.all(team.map((w, k) => this.ask<{ next: Float32Array; bad: Uint8Array }>(w, { do: 'gather', ranges: shares[k]!, rays, pass: i + 1 }))), next = join(got.map(g => g.next), 3, styles.length), bad = new Uint8Array(corners);
      got.forEach((g, k) => { let o = 0; for (const [a, b] of shares[k]!) { bad.set(g.bad.subarray(o, o + b - a), a); o += b - a; } });
      await Promise.all(team.map(w => this.ask(w, { do: 'take', next, bad }))); step(rays);
    }
    return this.ask(team[0]!, { do: 'finish' });
  }
}

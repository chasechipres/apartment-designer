// The room as it is now: the example, plus any found products put in it at their own size. Keeps the light in step.
import { even, unpack } from '../light/bake.ts';
import { Measure } from '../light/measure.ts';
import { footprint } from '../plan/geometry.ts';
import type { Placed } from '../plan/types.ts';
import type { Part } from '../scene/apartment.ts';
import { partsOf, type Home } from '../scene/home.ts';
import { paints, type Colors } from '../scene/colors.ts';
import type { StyleId } from '../scene/styles.ts';
import type { Coat } from './materials.ts';
import type { View } from './view.ts';

const NEAR = 30; // inches round a changed piece where the light is measured again (estimate)
const key = (piece: number | null, material: string) => `${piece ?? ''} ${material}`;
type Light = Map<string, Float32Array>;
export class Room {
  home: Home; onSwap: (() => void) | undefined;
  private readonly first: Home; private readonly view: View; private readonly base: Record<StyleId, Light>; private readonly swapped = new Map<number, Coat>(); private readonly kept = new Map<string, Light>(); private style: StyleId = 'japandi'; private colors: Colors = {}; private work: Measure | null = null;

  constructor(view: View, home: Home, parts: Part[], packed: Record<StyleId, Uint8Array>) {
    this.view = view; this.first = this.home = home;
    this.base = Object.fromEntries(Object.entries(packed).map(([s, bytes]) => {
      const all = unpack(bytes);
      let o = 0;
      return [s, new Map(parts.map(p => { const n = p.geometry.getAttribute('position').count * 3; return [key(p.piece, p.material), all.subarray(o, o += n)]; }))];
    })) as unknown as Record<StyleId, Light>;
  }
  setStyle(s: StyleId, colors: Colors = {}) { this.style = s; this.colors = colors; this.view.style(s, paints(colors)); this.relight(); }
  /** Puts a piece in place of the one that's there, or the first one back. */
  put(index: number, now: Placed | null, coat: Coat = {}) {
    const put = now ?? this.first.layout[index]!;
    if (now) this.swapped.set(index, coat); else this.swapped.delete(index);
    this.home = { ...this.home, layout: this.home.layout.map((p, i) => i === index ? put : p) };
    this.view.swap(index, partsOf(this.home).filter(p => p.piece === index), coat);
    this.relight(); this.onSwap?.();
  }
  private relight() {
    const { style, home } = this, base = this.base[style], parts = partsOf(home), wall = this.colors.wall, name = JSON.stringify([style, wall, [...this.swapped.keys()].sort().map(i => [i, home.layout[i]])]), ready = this.kept.get(name);
    this.work?.stop(); this.work = null;
    if ((!this.swapped.size && !wall) || ready) { this.view.shine((p, m) => ready?.get(key(p, m)) ?? base.get(key(p, m))!); return; }
    // walls send back most of the light, so a new color on them changes all of it. The other colors change too little to see
    // at once: the new piece gets the old one's usual light. Then the right one is measured in the background
    const light: Light = new Map(parts.map(p => {
      const k = key(p.piece, p.material), old = base.get(k), n = p.geometry.getAttribute('position').count * 3;
      if (old && old.length === n && !(p.piece !== null && this.swapped.has(p.piece))) return [k, old];
      const usual = [0, 1, 2].map(c => { const all = Array.from(old ?? [.2, .2, .2]).filter((_, i) => i % 3 === c).sort((a, b) => a - b); return all[Math.floor(all.length * .7)] ?? .2; });
      return [k, Float32Array.from({ length: n }, (_, i) => usual[i % 3]!)];
    }));
    this.view.shine((p, m) => light.get(key(p, m))!);
    const around = [...this.swapped.keys()].flatMap(i => [footprint(this.first.layout[i]!), footprint(home.layout[i]!)]).map(shape => { const x = shape.map(p => p[0]), y = shape.map(p => p[1]); return { l: Math.min(...x) - NEAR, r: Math.max(...x) + NEAR, t: Math.min(...y) - NEAR, b: Math.max(...y) + NEAR }; });
    const lit = new Float32Array(parts.reduce((n, p) => n + p.geometry.getAttribute('position').count * 3, 0)), which: number[] = [];
    let v = 0;
    for (const p of parts) {
      const at = p.geometry.getAttribute('position'), mine = p.piece !== null && this.swapped.has(p.piece);
      lit.set(light.get(key(p.piece, p.material))!, v * 3);
      for (let i = 0; i < at.count; i++, v++) if (wall || mine || (at.getY(i) < 60 && around.some(a => at.getX(i) > a.l && at.getX(i) < a.r && at.getZ(i) > a.t && at.getZ(i) < a.b))) which.push(v);
    }
    const work = this.work = new Measure(), list = Uint32Array.from(which);
    void work.touch(home, style, paints(this.colors), lit, list).then(out => {
      work.stop();
      if (this.work !== work) return;
      list.forEach((c, i) => { lit[c * 3] = out[i * 3]!; lit[c * 3 + 1] = out[i * 3 + 1]!; lit[c * 3 + 2] = out[i * 3 + 2]!; });
      even(parts, lit, list);
      let o = 0;
      const done: Light = new Map(parts.map(p => { const n = p.geometry.getAttribute('position').count * 3; return [key(p.piece, p.material), lit.subarray(o, o += n)]; }));
      this.kept.set(name, done);
      if (this.kept.size > 8) this.kept.delete(this.kept.keys().next().value!); // about 1.6 MB each
      this.view.shine((p, m) => done.get(key(p, m))!);
    }, () => work.stop()); // without workers the quick light stays
  }
}

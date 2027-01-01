// The room as it's drawn now, against the one the app opens on. Keeps the light in step.
import { even, unpack } from '../light/bake.ts';
import { Measure } from '../light/measure.ts';
import { firstLight, key, type Light } from '../light/quick.ts';
import { footprint } from '../plan/geometry.ts';
import type { Placed } from '../plan/types.ts';
import type { Part } from '../scene/apartment.ts';
import { partsOf, type Home } from '../scene/home.ts';
import { paints, type Colors } from '../scene/colors.ts';
import type { StyleId } from '../scene/styles.ts';
import type { Coat } from './materials.ts';
import type { View } from './view.ts';

const NEAR = 30; // inches round a changed piece where the light is measured again (estimate)
type Spots = (Placed | null)[];
export class Room {
  home: Home; onChange: (() => void) | undefined;
  private readonly first: Home; private readonly view: View; private readonly base: Record<StyleId, Light>; private coats: ReadonlyMap<number, Coat> = new Map(); private readonly kept = new Map<string, Light>(); private style: StyleId | null = null; private colors: Colors = {}; private work: Measure | null = null; private now: { look: string; light: Light; layout: Spots } | null = null;

  constructor(view: View, home: Home, parts: Part[], packed: Record<StyleId, Uint8Array>) {
    this.view = view; this.first = this.home = home;
    this.base = Object.fromEntries(Object.entries(packed).map(([s, bytes]) => {
      const all = unpack(bytes);
      let o = 0;
      return [s, new Map(parts.map(p => { const n = p.geometry.getAttribute('position').count * 3; return [key(p.piece, p.material), all.subarray(o, o += n)]; }))];
    })) as unknown as Record<StyleId, Light>;
  }
  /** Shows the room this way: only what's different is built again. A coat is the colors one piece has of its own. */
  show(style: StyleId, colors: Colors, layout: Spots, coats: ReadonlyMap<number, Coat>) {
    const was = this.home.layout, changed = Array.from({ length: Math.max(was.length, layout.length) }, (_, i) => i).filter(i => JSON.stringify([was[i] ?? null, this.coats.get(i)]) !== JSON.stringify([layout[i] ?? null, coats.get(i)])), painted = style !== this.style || JSON.stringify(colors) !== JSON.stringify(this.colors);
    if (!painted && !changed.length) return;
    this.style = style; this.colors = { ...colors }; this.coats = coats; this.home = { ...this.home, layout };
    if (painted) this.view.style(style, paints(colors));
    const parts = partsOf(this.home);
    for (const i of changed) this.view.swap(i, parts.filter(p => p.piece === i), coats.get(i) ?? {});
    this.relight(parts);
    if (changed.length) this.onChange?.();
  }
  private relight(parts: Part[]) {
    const { home } = this, style = this.style!, wall = this.colors.wall, look = JSON.stringify([style, wall]), base = wall && this.now?.look === look ? this.now.light : this.base[style], first = this.first.layout;
    const swapped = new Set(Array.from({ length: Math.max(first.length, home.layout.length) }, (_, i) => i).filter(i => this.coats.has(i) || JSON.stringify(first[i] ?? null) !== JSON.stringify(home.layout[i] ?? null))), name = JSON.stringify([style, wall, [...swapped].map(i => [i, home.layout[i], this.coats.get(i)])]), ready = this.kept.get(name);
    this.work?.stop(); this.work = null;
    if ((!swapped.size && !wall) || ready) { const light = ready ?? this.base[style]; this.now = { look, light, layout: home.layout }; this.view.shine((p, m) => light.get(key(p, m))!); return; }
    // walls send back most of the light, so a new color on them changes all of it. The other colors change too little to see
    // at once: a new or moved piece gets quick light for its shape, and the rest keep theirs. Then the right one is measured in the background
    const was = this.now, same = (i: number, spots: Spots) => JSON.stringify(spots[i] ?? null) === JSON.stringify(home.layout[i] ?? null);
    const light = firstLight(home, parts, base, base === was?.light ? was.layout : first, i => !swapped.has(i) ? base : was && same(i, was.layout) ? was.light : same(i, first) ? this.base[style] : null);
    this.view.shine((p, m) => light.get(key(p, m))!);
    const around = [...swapped].flatMap(i => [first[i], home.layout[i]].flatMap(p => p ? [footprint(p)] : [])).map(shape => { const x = shape.map(p => p[0]), y = shape.map(p => p[1]); return { l: Math.min(...x) - NEAR, r: Math.max(...x) + NEAR, t: Math.min(...y) - NEAR, b: Math.max(...y) + NEAR }; });
    const lamp = [...swapped].some(i => [first[i], home.layout[i]].some(p => p?.piece.own ? Object.values(p.piece.own.colors).some(c => c[0] === 'glow') : p?.piece.kind === 'lamp' || p?.piece.kind === 'nightstand')); // a lamp lights the whole room
    const lit = new Float32Array(parts.reduce((n, p) => n + p.geometry.getAttribute('position').count * 3, 0)), which: number[] = [];
    let v = 0;
    for (const p of parts) {
      const at = p.geometry.getAttribute('position'), mine = p.piece !== null && swapped.has(p.piece);
      lit.set(light.get(key(p.piece, p.material))!, v * 3);
      for (let i = 0; i < at.count; i++, v++) if (wall || lamp || mine || (at.getY(i) < 60 && around.some(a => at.getX(i) > a.l && at.getX(i) < a.r && at.getZ(i) > a.t && at.getZ(i) < a.b))) which.push(v);
    }
    const work = this.work = new Measure(), list = Uint32Array.from(which);
    void work.touch(home, style, paints(this.colors), lit, list).then(out => {
      work.stop();
      if (this.work !== work) return;
      list.forEach((c, i) => { lit[c * 3] = out[i * 3]!; lit[c * 3 + 1] = out[i * 3 + 1]!; lit[c * 3 + 2] = out[i * 3 + 2]!; });
      even(parts, lit, list);
      let o = 0;
      const done: Light = new Map(parts.map(p => { const n = p.geometry.getAttribute('position').count * 3; return [key(p.piece, p.material), lit.subarray(o, o += n)]; }));
      this.kept.set(name, done); this.now = { look, light: done, layout: home.layout };
      if (this.kept.size > 8) this.kept.delete(this.kept.keys().next().value!); // about 1.6 MB each
      this.view.shine((p, m) => done.get(key(p, m))!);
    }, () => work.stop()); // without workers the quick light stays
  }
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { unpack } from '../src/light/bake.ts';
import { firstLight, key, type Light } from '../src/light/quick.ts';
import { PIECES } from '../src/plan/pieces.ts';
import type { Placed } from '../src/plan/types.ts';
import { SHOWN, partsOf } from '../src/scene/home.ts';

const packed = JSON.parse(readFileSync(new URL('../assets/light.json', import.meta.url), 'utf8')) as { styles: Record<string, string> }, all = unpack(Buffer.from(packed.styles.japandi!, 'base64')), first = SHOWN.layout;
let o = 0;
const base: Light = new Map(partsOf(SHOWN).map(p => { const n = p.geometry.getAttribute('position').count * 3; return [key(p.piece, p.material), all.subarray(o, o += n)]; }));
const lit = (layout: (Placed | null)[], has = (i: number): Light | null => layout[i] === first[i] ? base : null) => { const home = { ...SHOWN, layout }, parts = partsOf(home); return { parts, light: firstLight(home, parts, base, first, has) }; };
const greens = (l: Float32Array) => Array.from({ length: l.length / 3 }, (_, i) => l[i * 3 + 1]!), mean = (l: number[]) => l.reduce((a, v) => a + v, 0) / l.length;
/** How uneven the light is, against how bright it is. One even light all over is 0, and then a sofa looks like a paper cutout. */
const shading = (l: number[]) => Math.sqrt(mean(l.map(v => (v - mean(l)) ** 2))) / mean(l);

test('every piece has shading from the first moment: at a new size, moved, or added', () => {
  const at = (piece: Placed['piece']): Placed => ({ piece, x: 70, y: 70, turn: -90 });
  const tries = [...first.flatMap((p, i) => [{ ...p, piece: { ...p.piece, w: p.piece.w * .95 } }, { ...p, x: p.x + 3 }].map(q => ({ i, layout: first.map((r, k) => k === i ? q : r) }))),
    ...Object.values(PIECES).map(p => ({ i: first.length, layout: [...first, at(p)] }))];
  for (const { i, layout } of tries) {
    const { parts, light } = lit(layout), name = `${layout[i]!.piece.name}, as number ${i}`, mine = parts.filter(p => p.piece === i);
    assert.ok(mine.length, name);
    for (const p of mine) {
      const l = light.get(key(i, p.material))!, g = greens(l);
      assert.equal(g.length, p.geometry.getAttribute('position').count, name); assert.ok(l.every(v => Number.isFinite(v) && v >= 0), name);
      if (g.length > 100) assert.ok(shading(g) > .2, `${name}: its ${p.material} is flat, ${shading(g)}`);
    }
  }
});
test('the quick light looks like the measured one', () => {
  const i = first.findIndex(p => p.piece.kind === 'sofa'), { light } = lit(first, k => k === i ? null : base), quick = greens(light.get(key(i, 'fabric'))!), real = greens(base.get(key(i, 'fabric'))!), q = mean(quick), r = mean(real);
  const alike = quick.reduce((a, v, k) => a + (v - q) * (real[k]! - r), 0) / quick.length / (shading(quick) * q * shading(real) * r);
  assert.ok(alike > .6, `${alike}`); assert.ok(Math.abs(q / r - 1) < .05);
});
test('a knob doesn’t darken the door it’s on', () => {
  const { parts, light } = lit([...first, { piece: PIECES.sideboard, x: 70, y: 70, turn: -90 }]), wood = parts.find(p => p.piece === first.length && p.material === 'wood')!.geometry, n = wood.getAttribute('normal'), at = wood.getAttribute('position');
  const door = greens(light.get(key(first.length, 'wood'))!).filter((_, v) => n.getX(v) > .9 && at.getY(v) > 12 && at.getY(v) < 24 && at.getX(v) > 70);
  assert.ok(door.length > 20); assert.ok(Math.min(...door) > mean(door) * .4, `${Math.min(...door)} against ${mean(door)}`);
});
test('a piece that leaves takes its shadow along, and what stays keeps its light', () => {
  const i = first.findIndex(p => p.piece.kind === 'sofa'), sofa = first[i]!, { parts, light } = lit(first.map((p, k) => k === i ? null : p)), wall = key(null, 'wall'), at = parts.find(p => p.piece === null && p.material === 'wall')!.geometry.getAttribute('position');
  const behind = (l: Light) => mean(greens(l.get(wall)!).filter((_, v) => at.getX(v) < 1 && Math.abs(at.getZ(v) - sofa.y) < 25 && at.getY(v) > 4 && at.getY(v) < 24));
  assert.ok(behind(light) > behind(base) * 2, `${behind(light)} against ${behind(base)}`);
  const chair = key(first.findIndex(p => p.piece.kind === 'armchair'), 'wood'); assert.equal(light.get(chair), base.get(chair));
  for (const [k, l] of lit([...first]).light) assert.equal(l, base.get(k), k); // nothing changed
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Bake, cornersOf, tables, unpack } from '../src/light/bake.ts';
import { Floor } from '../src/plan/path.ts';
import { SHOWN, STYLE_ORDER, partsOf } from '../src/scene/home.ts';

const { apartment, layout } = SHOWN, parts = () => partsOf(SHOWN);

test('the measured light belongs to the room as it is now', () => {
  const light = JSON.parse(readFileSync(new URL('../assets/light.json', import.meta.url), 'utf8')) as { corners: number; styles: Record<string, string> };
  assert.equal(light.corners, cornersOf(parts()), 'run npm run bake');
  for (const s of STYLE_ORDER) { const all = unpack(Buffer.from(light.styles[s]!, 'base64')); assert.equal(all.length, light.corners * 3); assert.ok(all.every(v => Number.isFinite(v) && v < 60)); }
});
test('furniture is as big as it says', () => {
  const all = parts();
  for (const [i, p] of layout.entries()) {
    if (p.piece.kind === 'table' || p.piece.kind === 'desk') continue; // their chairs stand around them
    const turned = Math.abs(p.turn % 180) === 90, w = turned ? p.piece.d : p.piece.w, d = turned ? p.piece.w : p.piece.d;
    if (p.turn % 90) continue;
    let left = Infinity, right = -Infinity, front = -Infinity, back = Infinity;
    for (const q of all.filter(q => q.piece === i)) { q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox!; left = Math.min(left, b.min.x); right = Math.max(right, b.max.x); back = Math.min(back, b.min.z); front = Math.max(front, b.max.z); }
    assert.ok(right - left < w + 6 && front - back < d + 6, `${p.piece.name}: ${right - left} by ${front - back}, not ${w} by ${d}`);
  }
});
test('walking goes round the furniture, and all over the room', () => {
  const floor = new Floor(apartment, layout);
  assert.equal(floor.canStand(40, 62), false); // the sofa
  for (const to of [[60, 235], [100, 90], [100, 20], [172, 280]] as const) {
    const way = floor.way([172, 152], floor.near(to[0], to[1]));
    assert.ok(way.length > 0, `no way to ${to.join()}`);
    let from = [172, 152] as readonly [number, number];
    for (const p of way) { for (let i = 1; i <= 20; i++) assert.ok(floor.canStand(from[0] + (p[0] - from[0]) * i / 20, from[1] + (p[1] - from[1]) * i / 20)); from = p; }
  }
});
test('in the evening style, the lamp lights the floor beside it', () => {
  const lamp = layout.findIndex(p => p.piece.kind === 'lamp'), { x, y } = layout[lamp]!;
  const floor = (without: boolean) => {
    const all = partsOf({ ...SHOWN, layout: layout.map((p, i) => i === lamp && without ? null : p) }), t = tables(cornersOf(all), 1), bake = new Bake(apartment, all, ['moody'], t), light = new Float32Array(t.window);
    let start = 0;
    for (const p of all) {
      const at = p.geometry.getAttribute('position');
      if (p.piece === null && p.material === 'floor') { const which = Array.from({ length: at.count }, (_, i) => i).filter(i => Math.hypot(at.getX(i) - x, at.getZ(i) - y) < 30); for (const i of which) bake.direct(start + i, start + i + 1, 3); return which.reduce((sum, i) => sum + light[(start + i) * 3 + 1]!, 0) / which.length; }
      start += at.count;
    }
    return 0;
  };
  assert.ok(floor(false) > floor(true) * 1.5);
});

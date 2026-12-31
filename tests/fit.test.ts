import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES } from '../src/plan/pieces.ts';
import { corner, cornerLayout } from '../src/plan/examples.ts';
import { CHOICES, PARTS, ownCoat, paints } from '../src/scene/colors.ts';
import { replace, troubles } from '../src/shop/fit.ts';

const at = (kind: string) => cornerLayout.findIndex(p => p.piece.kind === kind);
const swap = (kind: string, size: object) => { const i = at(kind), old = cornerLayout[i]!; return troubles(corner, cornerLayout, i, replace(corner, old, { ...old.piece, ...size })); };
test('a piece of the same size fits, and its back stays on the wall', () => {
  for (const [i, p] of cornerLayout.entries()) assert.deepEqual(troubles(corner, cornerLayout, i, p), [], p.piece.name);
  const old = cornerLayout[at('sofa')]!, now = replace(corner, old, { ...old.piece, d: 41 });
  assert.equal(now.x - now.piece.d / 2, old.x - old.piece.d / 2);
});
test('a piece that doesn’t fit says why', () => {
  assert.deepEqual(swap('sofa', { w: 108 }).slice(0, 1), ['Runs into the floor lamp']);
  assert.match(swap('dresser', { d: 46 }).join(), /door|bed|walk/);
  assert.match(swap('table', { w: 72, d: 36, shape: 'rectangular' }).join(), /walk/);
  assert.match(swap('bed', { d: 160 }).join(), /Too big|Runs into/);
});

test('picked colors reach the paint', () => {
  assert.deepEqual(paints({ wall: 'sage', accent: 'dusty pink' }), { wall: '#B4BFA0', accent: '#C99A92', fabric2: '#C99A92', throw: '#C99A92' });
  assert.deepEqual(paints({ wall: 'no such color' }), {});
  for (const p of PARTS) assert.equal(new Set(CHOICES[p].of.map(c => c.name)).size, CHOICES[p].of.length);
  assert.deepEqual(ownCoat({ ...PIECES.sofa, color: 'blue #336699' }), { fabric: '#336699' }); assert.ok(Array.isArray(ownCoat({ ...PIECES.bed, color: 'oak #996633' }).wood)); assert.deepEqual(ownCoat(PIECES.sofa), {}); assert.deepEqual(ownCoat({ ...PIECES.plant, color: 'red #aa0000' }), {});
});

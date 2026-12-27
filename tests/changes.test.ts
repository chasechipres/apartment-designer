import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, drawn, fresh, misfits, read, shown, write, type Mine } from '../src/app/mine.ts';
import { join, listOf, readList, showing, split, takeBack, type Change } from '../src/app/changes.ts';
import { SHOWN } from '../src/scene/home.ts';
import { tools } from '../src/shop/ask.ts';

/** A room that keeps a list, as the page does. */
class Kept {
  m: Mine = fresh(); list: Change[] = [];
  do(go: (m: Mine) => void, asked?: string[]) { const was = read(write(this.m)).mine; go(this.m); this.list = join(this.list, split(was, this.m, asked)); return this; }
  look(input: Record<string, unknown>) { return this.do(m => { tools(m, () => {}).find(t => t.name === 'look')!.execute(input); }); }
  get names() { return showing(this.m, this.list).map(c => c.name); }
  back(name: string) { const c = this.list.find(c => c.name === name); assert.ok(c, `${name} is on the list: ${this.names.join(', ')}`); const r = takeBack(this.m, this.list, c); this.m = r.mine; this.list = r.list; return r.moved; }
}
const at = (m: Mine, id: string) => drawn(m)[m.ids.indexOf(id)] ?? null;
const evening = () => new Kept().look({ wall: 'warm clay #B9826A' })
  .do(m => { arrange(m, [{ id: 'sofa', remove: true }, { add: 'l-shaped sofa' }]); }, ['sectional'])
  .do(m => { arrange(m, [{ id: 'dining table', width: 72, depth: 38, shape: 'rectangular' }]); }, ['table']).look({ accent: 'mustard yellow', style: 'midcentury' })
  .do(m => { arrange(m, [{ id: 'armchair', color: 'rust #A8583A' }, { add: 'floor lamp', near: 'armchair' }]); }, ['armchair', 'lamp 2']);

test('every change is on the list by itself, with a plain name', () => {
  assert.deepEqual(evening().names, ['Warm clay walls', 'L-shaped sofa', 'Bigger rectangular dining table', 'Mid-century style', 'Mustard yellow pillows', 'Floor lamp 2', 'Rust armchair']);
});
test('one change goes back and the others stay', () => {
  const k = evening(), moved = k.back('L-shaped sofa');
  assert.ok(at(k.m, 'sofa')); assert.equal(at(k.m, 'sectional'), null); assert.deepEqual(at(k.m, 'coffee'), SHOWN.layout.find(p => p.piece.kind === 'coffee'), 'what made room for it goes back too');
  assert.deepEqual([k.m.colors.wall, k.m.style, at(k.m, 'armchair')!.piece.color, at(k.m, 'table')!.piece.w], ['warm clay #B9826A', 'midcentury', 'rust #A8583A', 72]); assert.deepEqual(misfits(k.m), []); assert.deepEqual(moved, []);
  k.back('Warm clay walls'); assert.equal(k.m.colors.wall, undefined); assert.equal(k.m.colors.accent, 'mustard yellow');
});
test('taking back every change, in any order, gives the first room', () => {
  for (const order of [(n: string[]) => n[0]!, (n: string[]) => n.at(-1)!, (n: string[]) => n[Math.floor(n.length / 2)]!]) {
    const k = evening(); for (let i = 0; k.names.length && i < 20; i++) k.back(order(k.names));
    assert.deepEqual(k.names, []); assert.deepEqual(shown(k.m).slice(0, SHOWN.layout.length), SHOWN.layout); assert.deepEqual(write(k.m), { style: 'japandi' });
  }
});
test('when something else stands there now, other pieces move, and it says which', () => {
  const k = new Kept().do(m => { arrange(m, [{ id: 'floor lamp', near: 'armchair' }]); }, ['lamp']).do(m => { arrange(m, [{ add: 'plant', x: 13, y: 117 }]); }, ['plant 2']), moved = k.back('Floor lamp moved');
  assert.deepEqual(misfits(k.m), []); assert.deepEqual(at(k.m, 'lamp'), SHOWN.layout.find(p => p.piece.kind === 'lamp')); assert.deepEqual(moved, ['plant 2']);
});
test('a newer change of the same thing takes over, and going back to the start takes it off', () => {
  const k = new Kept().look({ wall: 'sage' }).look({ wall: 'terracotta' }); assert.deepEqual(k.names, ['Terracotta walls']);
  k.back('Terracotta walls'); assert.equal(k.m.colors.wall, undefined); k.look({ wall: 'sage' }).look({ wall: 'style' }); assert.deepEqual(k.names, []);
});
test('a room from before the list, or from a code, gets one', () => {
  const m = fresh(); m.colors.wall = 'sage'; arrange(m, [{ id: 'plant', remove: true }]);
  assert.deepEqual(listOf(m).map(c => c.name), ['Sage walls', 'Plant taken out']);
});
test('a list that was tampered with can’t bring anything wrong into the room', () => {
  for (const v of [null, 7, 'x', {}, [null, 1, { name: 'x' }, { name: 'x', did: { wall: 1 } }]]) assert.deepEqual(readList(v), []);
  const bad = readList([{ name: 'x', did: { wall: ['red"><img src=x>', 'sage'], 'there piano': [[[1, 1, 0], [9, 9, 9], null, null], false], 'there sofa': ['nonsense', true], '__proto__ x': [1, 2] } }]), m = fresh(); m.colors.wall = 'sage';
  try { const { mine } = takeBack(m, bad, bad[0]!); assert.equal(mine.colors.wall, undefined); assert.ok(!mine.ids.includes('piano')); } catch (e) { assert.ok(e instanceof Error); }
});

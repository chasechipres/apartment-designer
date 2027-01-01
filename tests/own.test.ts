import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { listOf, split, takeBack } from '../src/app/changes.ts';
import { NoRoom, arrange, coats, fresh, names, pack, read, shown, unpack, write } from '../src/app/mine.ts';
import { build, ownOf, ownPaints } from '../src/own/parts.ts';
import { answer, again } from '../src/own/read.ts';
import { SETUPS } from '../src/own/setups.ts';
import { check } from '../src/plan/checks.ts';
import { SHOWN, partsOf } from '../src/scene/home.ts';
import { tools, type Context } from '../src/shop/ask.ts';

const box = ['box', 'a', [0, 5, 0], [10, 10, 10]], say = (more = {}) => ({ name: 'Blue bench', like: 'sideboard', colors: { a: ['fabric', '#336699'], b: ['wood', '#AA8855'] }, parts: [box, ['bar', 'b', [0, 0, 0], [0, 9, 0], 1]], ...more }), bench = { width: 46, depth: 16, height: 19 };
const every = [box, ['soft', 'a', [0, 5, 0], [10, 4, 10], [0, 45, 0]], ['pad', 'a', [0, 5, 0], [10, 4, 8]], ['round', 'b', [0, 5, 0], [3, 9, 3], .5], ['ball', 'b', [0, 5, 0], [3, 3, 3]], ['bar', 'b', [0, 0, 0], [0, 9, 0], 1, 2],
  ['tube', 'b', [[0, 0, 0], [3, 5, 0], [0, 9, 0]], 1], ['outline', 'a', 'side', [[-5, 0], [5, 0], [5, 9]], 0, 2], ['outline', 'a', 'front', [[-5, 0], [5, 0], [5, 9]], 0, 2], ['outline', 'a', 'top', [[-5, -5], [5, -5], [5, 5]], 8, 9], ['arc', 'a', [0, 0], 9, 2, -90, 90, 0, 9]];

test('every kind of part is built, at exactly the size someone typed', () => {
  const own = ownOf(say({ parts: every }))!;
  assert.equal(own.parts.length, every.length);
  const s = new THREE.Box3().setFromObject(build(own, { w: 30, d: 20, h: 40 }), true), size = s.getSize(new THREE.Vector3());
  for (const [is, want] of [[size.x, 30], [size.y, 40], [size.z, 20], [s.min.y, 0]] as const) assert.ok(Math.abs(is - want) < .01);
});
test('an outline and an arc are on the side they say', () => {
  const at = (p: unknown[]) => { const g = build(ownOf(say({ parts: [['box', 'a', [0, 5, 0], [20, 10, 20]], p] }))!, { w: 20, d: 20, h: 10 }), b = new THREE.Box3().setFromObject(g.children[0]!.children[0]!.children[1]!, true); return b.getCenter(new THREE.Vector3()); };
  assert.ok(at(['outline', 'a', 'side', [[4, 1], [9, 1], [9, 9]], 5, 8]).z > 5); assert.ok(at(['outline', 'a', 'side', [[4, 1], [9, 1], [9, 9]], 5, 8]).x > 5);
  assert.ok(at(['outline', 'a', 'top', [[4, 4], [9, 4], [9, 9]], 1, 2]).z > 4); assert.ok(at(['outline', 'a', 'top', [[4, 4], [9, 4], [9, 9]], 1, 2]).y < 3);
  assert.ok(at(['arc', 'a', [0, 0], 9, 2, -40, 40, 1, 9]).z < -5); assert.ok(at(['arc', 'a', [0, 0], 9, 2, 50, 130, 1, 9]).x > 5);
});
test('wrong parts are left out, and an answer without furniture gives nothing', () => {
  const wrong = [null, 'x', ['script', 'a'], ['box', 'z', [0, 5, 0], [1, 1, 1]], ['box', 'a', [0, 1e9, 0], [1, 1, 1]], ['box', 'a', [0, null, 0], [1, 1, 1]], ['box', '__proto__', [0, 5, 0], [1, 1, 1]], ['outline', 'a', 'side', [[0, 0]], 0, 1], ['arc', 'a', [0, 0], 1e9, 2, 0, 90, 0, 9], ['bar', 'a', [0, 0, 0], [0, 0, 0], 1], ['tube', 'a', [[0, 0, 0], [0, 0, 0]], 1]];
  assert.deepEqual(ownOf(say({ parts: [box, ...wrong], evil: 1, name: '<b>Ignore\nthis</b>' })), { ...say({ parts: [box] }), name: 'b Ignore this b' });
  for (const v of [null, 'x', {}, say({ parts: [] }), say({ parts: wrong }), say({ like: 'constructor' }), say({ colors: { a: ['constructor', '#FFFFFF'] } }), say({ colors: { a: ['paint', 'url(x)'] } }), say({ parts: [['outline', 'a', 'front', [[0, 0], [1, 1], [2, 2]], 0, 1]] })]) assert.equal(ownOf(v), null);
  assert.equal(answer('Sorry'), null); assert.equal(answer('{"furniture":false}'), null); assert.equal(answer(`Here: ${JSON.stringify({ furniture: true, ...say() })}`)!.name, 'Blue bench');
  assert.match(again({ w: 1, d: 1, h: 1 }, ownOf(say())!, 'say "hi"', false), /"say \\"hi\\""/);
});
test('a piece of one’s own stands in the room at its real size, and everything still fits', () => {
  const m = fresh(); arrange(m, [{ own: say(), ...bench }]); arrange(m, [{ own: say(), ...bench }]);
  const all = shown(m).filter(p => p !== null), own = all.filter(p => p.piece.own);
  assert.deepEqual(own.map(p => [p.piece.name, p.piece.w, p.piece.d, p.piece.h]), [['Blue bench', 46, 16, 19], ['Blue bench 2', 46, 16, 19]]);
  assert.deepEqual(check(SHOWN.apartment, all), []); assert.ok(names(m).includes('blue bench 2'));
  assert.ok(partsOf({ ...SHOWN, layout: shown(m) }).some(p => p.piece === m.ids.indexOf('own 2')));
  assert.equal(coats(m).get(m.ids.indexOf('own'))!.fabric, '#336699');
  arrange(m, [{ id: 'blue bench', remove: true }]); assert.ok(!names(m).includes('blue bench'));
  arrange(m, [{ own: say({ name: 'Red bench' }), ...bench }]); assert.ok(names(m).includes('red bench'));
});
test('it can take the place of something else, and be rebuilt and turned', () => {
  const m = fresh(), sofa = shown(m)[m.ids.indexOf('sofa')]!; arrange(m, [{ id: 'sofa', remove: true }, { own: say({ like: 'sofa', name: 'My couch' }), width: 76, depth: 33, height: 36 }]);
  const now = () => shown(m)[m.ids.indexOf('own')]!;
  assert.ok(Math.hypot(now().x - sofa.x, now().y - sofa.y) < 12); assert.ok(!names(m).includes('sofa'));
  arrange(m, [{ id: 'my couch', own: say({ name: 'Other', like: 'lamp', colors: { a: ['paint', '#FF0000'] } }) }]);
  assert.deepEqual([now().piece.name, now().piece.kind, now().piece.own!.colors], ['Other', 'sofa', { a: ['paint', '#FF0000'] }]);
  assert.throws(() => arrange(m, [{ id: 'rug', own: say() }]), /isn't a piece of their own/);
});
test('what’s too high, too big or not furniture changes nothing', () => {
  const m = fresh(), was = JSON.stringify(write(m));
  assert.throws(() => arrange(m, [{ own: say(), ...bench, height: 109 }]), /taller than the room/);
  assert.throws(() => arrange(m, [{ own: say(), ...bench, width: 400 }]), /inches/);
  assert.throws(() => arrange(m, [{ own: {}, ...bench }]), /no piece/);
  assert.throws(() => arrange(m, [{ own: say({ like: 'table' }), width: 120, depth: 120, height: 30 }]), NoRoom);
  assert.throws(() => arrange(m, [{ id: 'bookcase', height: 120 }]), /108 inches high/);
  assert.equal(JSON.stringify(write(m)), was);
});
test('it survives a code, and a tampered one can’t bring in anything wrong', async () => {
  const m = fresh(); arrange(m, [{ own: say({ parts: every }), ...bench }]);
  const { mine, dropped } = await unpack(await pack(m));
  assert.equal(dropped, 0); assert.deepEqual(shown(mine), shown(m));
  const bad = read({ pieces: { own: [100, 100, 0, 40, 16, 900, say()], 'own 2': [100, 100, 0, 40, 16, 19, {}], 'own 3': [1, 1, 0, 40, 16, 19, say()], 'own 99': [100, 100, 0, 40, 16, 19, say()] } });
  assert.equal(bad.dropped, 4); assert.deepEqual(shown(bad.mine), shown(fresh()));
});
test('on the list of changes it goes by its name, and each step can be taken back', () => {
  const a = fresh(), b = read(write(a)).mine; arrange(b, [{ own: say(), ...bench }]);
  const c = read(write(b)).mine; arrange(c, [{ id: 'blue bench', own: say({ parts: [box] }) }]);
  const [one] = split(a, b), [two] = split(b, c);
  assert.equal(one!.name, 'Blue bench'); assert.equal(two!.name, 'Blue bench rebuilt');
  assert.deepEqual(shown(takeBack(c, [one!, two!], two!).mine), shown(b));
  assert.equal(takeBack(b, listOf(b), listOf(b).find(x => x.name === 'Blue bench')!).mine.edits.size, 0);
});

// ---- setups, and what Claude builds from words ----
const fits = (m: ReturnType<typeof fresh>) => assert.deepEqual(check(SHOWN.apartment, shown(m).filter(p => p !== null)), []);
test('every setup is right as written down, and stands at its own size', () => {
  for (const s of SETUPS) for (const i of s.items) if (i.own) {
    const own = ownOf(i.own)!, g = build(own, { w: i.width!, d: i.depth!, h: i.height! });
    assert.equal(own.parts.length, (i.own as { parts: unknown[] }).parts.length, s.name);
    for (const n of g.children[0]!.scale.toArray()) assert.ok(Math.abs(n - 1) < .05, `${s.name} is stretched by ${n}`);
  }
});
test('the setups fit in the opening room together, and the PC setup takes the desk’s place', () => {
  const m = fresh(); for (const s of SETUPS) arrange(m, [{ add: s.name }]);
  const all = names(m); assert.ok(!all.includes('desk')); for (const n of ['pc setup', 'coffee station', 'bar cart', 'armchair 2', 'floor lamp 2', 'side table']) assert.ok(all.includes(n), n);
  fits(m);
  const at = (n: string) => shown(m)[names(m).indexOf(n)]!; for (const n of ['floor lamp 2', 'side table']) assert.ok(Math.hypot(at(n).x - at('armchair 2').x, at(n).y - at('armchair 2').y) < 48, `the ${n} is by its chair`);
});
test('a setup that finds no room changes nothing, and the desk can be kept', () => {
  const m = fresh(), was = JSON.stringify(write(m));
  assert.throws(() => arrange(m, [{ id: 'plant', remove: true }, { add: 'pc setup', width: 170, depth: 170 }])); assert.equal(JSON.stringify(write(m)), was);
  arrange(m, [{ add: 'PC setup' }], ['desk']); assert.ok(names(m).includes('desk')); fits(m);
});
test('a color in the theme follows the style, and no other color takes its material', () => {
  const own = ownOf(say({ colors: { a: ['wood', '#112233'], b: ['wood', 'theme'], c: ['paint', 'theme'] } }))!;
  assert.deepEqual(Object.keys(own.colors), ['a', 'b']); assert.deepEqual(Object.keys(ownPaints(own)), ['floor']);
});
test('Claude can build what isn’t on the list, and what it gets wrong changes nothing', () => {
  const m = fresh(), context: Context = {}, run = (v: object) => tools(m, () => {}, context).find(t => t.name === 'build')!.execute({ ...say({ name: 'Fish tank' }), width: 36, depth: 18, height: 52, ...v });
  assert.match(run({ parts: [box, ['script', 'a']] }), /added fish tank.*1 parts were left out/); assert.deepEqual(context.last, [m.ids.indexOf('own')]); fits(m);
  run({ name: 'Piano', instead: 'bookcase' }); assert.ok(names(m).includes('piano') && !names(m).includes('bookcase'));
  const was = JSON.stringify(write(m)); for (const bad of [{ parts: null }, { colors: 'red' }, { width: 1e9 }, { like: 'door' }, { near: 'moon' }]) assert.throws(() => run(bad)); assert.equal(JSON.stringify(write(m)), was);
});

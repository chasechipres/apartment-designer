import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, wayIn } from '../src/plan/checks.ts';
import { corner, cornerLayout, studio, studioLayout, topFloor, topFloorLayout } from '../src/plan/examples.ts';
import { distance, footprint, overlap, turnedBox } from '../src/plan/geometry.ts';
import { against, PIECES } from '../src/plan/pieces.ts';
import { feetAndInches, inchesPerPixel, parseLength } from '../src/plan/scale.ts';
import type { Placed } from '../src/plan/types.ts';

const without = (layout: Placed[], kind: string) => layout.filter(p => p.piece.kind !== kind);

test('the furnished examples have nothing wrong with them', () => {
  assert.deepEqual(check(corner, cornerLayout), []);
  assert.deepEqual(check(studio, studioLayout), []);
  assert.deepEqual(check(topFloor, topFloorLayout), []);
});

test('a dresser in the way stops the bedroom door, and says how far it opens', () => {
  const [problem, ...rest] = check(corner, [...without(cornerLayout, 'dresser'), against('dresser', 'left', 185, 74)]);
  assert.equal(rest.length, 0);
  assert.ok(problem?.type === 'door');
  assert.equal(problem.door.id, 'bedroom');
  assert.equal(problem.piece.piece.kind, 'dresser');
  assert.equal(problem.opens, 41); // worked out by hand: the corner is 14 in across and 12 in up from the hinge, atan(12 / 14) = 40.6
  assert.ok(Math.abs(problem.gap - 7.4) < .1);
});

test('a sideboard behind the dining table leaves too little room for a chair', () => {
  const problems = check(corner, [...cornerLayout, against('sideboard', 'left', 0, 160)]);
  const chair = problems.find(p => p.type === 'chair');
  assert.ok(chair?.type === 'chair');
  assert.ok(Math.abs(chair.room - 13) < .1);
});

test('pieces that overlap or leave the room are reported', () => {
  const both = check(corner, [against('bed', 'right', 336, 26), against('desk', 'right', 336, 60)]);
  assert.deepEqual(both.map(p => p.type), ['overlap']);
  assert.deepEqual(check(corner, [against('sofa', 'left', -10, 18)]).map(p => p.type), ['outside']);
});

test('the sofa needs its legs off for a 32 in door, not for a 36 in one', () => {
  assert.deepEqual(wayIn(corner, PIECES.sofa), { fits: true, legsOff: false });
  assert.deepEqual(wayIn(topFloor, PIECES.sofa), { fits: true, legsOff: true });
  assert.deepEqual(wayIn(topFloor, { ...PIECES.sofa, legs: 0 }), { fits: false, door: 31 });
});

test('shapes: touching is not overlapping, and distance is measured edge to edge', () => {
  const a = turnedBox(0, 0, 10, 10, 0), b = turnedBox(10, 0, 10, 10, 0);
  assert.equal(overlap(a, b), false);
  assert.equal(overlap(a, turnedBox(9, 0, 10, 10, 0)), true);
  assert.equal(distance(a, turnedBox(25, 0, 10, 10, 0)), 15);
  const [x, y] = footprint(against('sofa', 'left', 0, 18))[0]!; // turned a quarter, the back's corner is at the wall
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y - 106) < 1e-9);
});

test('lengths read the way people type them', () => {
  for (const [text, inches] of [[`12'6"`, 150], ['12 ft 6 in', 150], ['12’ 6”', 150], ['150 in', 150], ['12', 144], ['381 cm', 150], ['3.81 m', 150]] as const)
    assert.ok(Math.abs((parseLength(text) ?? NaN) - inches) < 1e-9, text);
  for (const text of ['', 'wide', '-3 ft', '12 6 4']) assert.equal(parseLength(text), null, text);
  assert.equal(feetAndInches(150), '12′ 6″');
  assert.equal(feetAndInches(144), '12′');
  assert.equal(feetAndInches(9.6), '10″');
  assert.equal(inchesPerPixel([0, 0], [300, 400], 250), .5);
  assert.throws(() => inchesPerPixel([5, 5], [5, 5], 100));
});

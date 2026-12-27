import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three/webgpu';
import { Walk } from '../src/app/walk.ts';
import type { Floor } from '../src/plan/path.ts';

/** A stand-in for the page: just enough to take events. */
function open() {
  const page = new EventTarget(), canvas = Object.assign(new EventTarget(), { ownerDocument: page, clientHeight: 800, focus() {}, setPointerCapture() {} });
  const floor = { near: (x: number, y: number) => [x, y], way: () => [], canStand: (x: number, y: number) => x > 20 && y > 20 && !(x > 130 && x < 140) } as unknown as Floor, taps: number[][] = [];
  const walk = new Walk(canvas as unknown as HTMLElement, new THREE.PerspectiveCamera(), floor, [100, 100], [100, 60, 0]);
  walk.onTap = (x, y) => { taps.push([x, y]); };
  const send = (type: string, x: number, more: object = {}) => { const e = Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: x, clientY: 200, ...more }); canvas.dispatchEvent(e); return e; };
  const key = (type: string, target: EventTarget) => { const e = Object.assign(new Event(type, { cancelable: true }), { code: 'ArrowLeft' }); Object.defineProperty(e, 'target', { value: target }); page.dispatchEvent(e); };
  return { walk, taps, send, key, canvas };
}
for (const [name, more] of Object.entries({ left: { button: 0, buttons: 1 }, touch: { pointerType: 'touch' } })) {
  test(`${name}: a drag looks around and opens nothing`, () => {
    const { walk, taps, send } = open(), before = walk.spot.yaw;
    send('pointerdown', 300, more); send('pointermove', 340, more); send('pointermove', 400, more); send('pointerup', 400, { ...more, buttons: 0 });
    assert.ok(walk.spot.yaw > before + .05); assert.deepEqual(taps, []);
  });
  test(`${name}: a press that stays put is a tap, and doesn't turn the view`, () => {
    const { walk, taps, send } = open(), before = walk.spot.yaw;
    send('pointerdown', 300, more); send('pointermove', 303, more); send('pointerup', 303, { ...more, buttons: 0 });
    assert.equal(walk.spot.yaw, before); assert.deepEqual(taps, [[303, 200]]);
  });
}
const RIGHT = { button: 2, buttons: 2 };
test('a right drag slides through the room and keeps looking the same way', () => {
  const { walk, taps, send } = open(), { at, yaw } = walk.spot; // looking up the plan, where y gets smaller
  send('pointerdown', 300, RIGHT); send('pointermove', 330, RIGHT); send('pointermove', 330, { ...RIGHT, clientY: 260 }); send('pointerup', 330, { button: 2, buttons: 0 });
  assert.equal(walk.spot.yaw, yaw); assert.ok(walk.spot.at[0] < at[0] - 2, 'pulled to the right, so you go left'); assert.ok(walk.spot.at[1] < at[1] - 4, 'pulled closer, so you go ahead'); assert.deepEqual(taps, []);
});
test('a quick right drag can’t jump over what’s in the way', () => {
  const { walk, send } = open();
  send('pointerdown', 1500, RIGHT); send('pointermove', 0, RIGHT); assert.ok(walk.spot.at[0] > 125 && walk.spot.at[0] <= 130, String(walk.spot.at[0]));
});
test('a right click that stays put does nothing', () => {
  const { walk, taps, send } = open(), before = walk.spot;
  send('pointerdown', 300, RIGHT); send('pointerup', 300, { button: 2, buttons: 0 }); assert.deepEqual(taps, []); assert.deepEqual(walk.spot, before); assert.ok(send('contextmenu', 300).defaultPrevented);
});
test("a press never starts the browser's own selecting, dragging or menu", () => {
  const { send } = open();
  for (const type of ['pointerdown', 'mousedown', 'dragstart', 'selectstart', 'contextmenu']) assert.ok(send(type, 300).defaultPrevented, type);
});
test('a mouse let go outside the page stops turning the view', () => {
  const { walk, send } = open();
  send('pointerdown', 300); send('pointermove', 400); send('pointermove', 420, { buttons: 0 });
  const after = walk.spot.yaw; send('pointermove', 600, { buttons: 0 }); assert.equal(walk.spot.yaw, after);
});
test('arrow keys turn the view, but not while a control has them', () => {
  const { walk, key, canvas } = open(), before = walk.spot.yaw;
  key('keydown', new EventTarget()); walk.step(100); assert.equal(walk.spot.yaw, before);
  key('keydown', canvas); walk.step(100); assert.ok(walk.spot.yaw > before);
});

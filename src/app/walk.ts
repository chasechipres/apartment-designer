// Looking around and walking: drag to look, drag with the right button to slide through the room, tap the floor to go there, arrow keys or WASD, pinch or wheel to zoom.
import * as THREE from 'three/webgpu';
import type { Floor } from '../plan/path.ts';
import type { Point } from '../plan/types.ts';

const EYES = 60, STROLL = 62; // inches, and inches a second: a person's eyes and an easy walk (estimates)
const HELD = 100; // inches: in a slide, things this far away stay under the pointer. About the middle of the room
export class Walk {
  onTap: ((x: number, y: number) => void) | undefined; onFirst: (() => void) | undefined;
  floor: Floor;
  private readonly canvas: HTMLElement; private readonly camera: THREE.PerspectiveCamera; private at: Point; private yaw: number; private tilt: number; private way: Point[] = []; private zoom = 1;
  private readonly keys = new Set<string>(); private readonly fingers = new Map<number, { x: number; y: number }>(); private from = { x: 0, y: 0, time: 0, far: false }; private button = 0; private spread = 0; private drift = { yaw: 0, tilt: 0 }; private busy = true;

  constructor(canvas: HTMLElement, camera: THREE.PerspectiveCamera, floor: Floor, at: Point, look: [number, number, number]) {
    this.canvas = canvas; this.camera = camera; this.floor = floor; this.at = floor.near(...at);
    this.yaw = Math.atan2(-(look[0] - this.at[0]), -(look[2] - this.at[1])); this.tilt = Math.atan2(look[1] - EYES, Math.hypot(look[0] - this.at[0], look[2] - this.at[1]));
    const page = canvas.ownerDocument;
    // A press belongs to the room. Left alone, the browser can start selecting text or dragging the selection, and then it cancels the pointer.
    for (const kind of ['mousedown', 'dragstart', 'selectstart', 'contextmenu']) canvas.addEventListener(kind, e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      e.preventDefault(); canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId); this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.button = e.pointerType === 'mouse' ? (e.ctrlKey ? 2 : e.button) : 0; // control and a click is a Mac's right click
      if (this.fingers.size === 1) { this.from = { x: e.clientX, y: e.clientY, time: e.timeStamp, far: false }; this.drift = { yaw: 0, tilt: 0 }; } else { this.from.far = true; this.spread = this.apart(); }
    });
    canvas.addEventListener('pointermove', e => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      if (e.pointerType === 'mouse' && !e.buttons) { this.fingers.delete(e.pointerId); return; } // let go where this page couldn't see it
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      f.x = e.clientX; f.y = e.clientY;
      if (this.fingers.size > 1) { const now = this.apart(); this.magnify(now / (this.spread || now)); this.spread = now; return; }
      if (!this.from.far && Math.hypot(e.clientX - this.from.x, e.clientY - this.from.y) < 6) return;
      this.from.far = true; this.first();
      if (this.button === 2) { this.slide(dx, dy); return; }
      const turn = this.camera.fov * Math.PI / 180 / canvas.clientHeight; // the room follows the finger
      this.turn(dx * turn, dy * turn); this.drift = { yaw: dx * turn, tilt: dy * turn };
    });
    const up = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && this.button !== 2 && !this.from.far && e.timeStamp - this.from.time < 500) { this.drift = { yaw: 0, tilt: 0 }; this.onTap?.(e.clientX, e.clientY); }
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.magnify(Math.exp(-e.deltaY * .0012)); }, { passive: false });
    page.addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k || (e.target !== canvas && e.target !== page.body) || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); this.keys.add(k); this.way = []; this.first(); });
    page.addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.keys.delete(k); });
    canvas.addEventListener('blur', () => this.keys.clear()); page.defaultView?.addEventListener('blur', () => this.keys.clear());
    this.place();
  }
  private first() { this.onFirst?.(); this.onFirst = undefined; }
  private apart() { const [a, b] = [...this.fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  private magnify(by: number) { this.zoom = Math.min(2.6, Math.max(1, this.zoom * by)); this.camera.zoom = this.zoom; this.camera.updateProjectionMatrix(); this.busy = true; }
  private turn(yaw: number, tilt: number) { this.aim = null; this.yaw += yaw / this.zoom; this.tilt = Math.min(1.2, Math.max(-1.2, this.tilt + tilt / this.zoom)); this.busy = true; }
  /** A small step, sliding along what's in the way. Says whether there was room for it. */
  private go(dx: number, dy: number): boolean {
    const [x, y] = this.at;
    if (this.floor.canStand(x + dx, y + dy)) this.at = [x + dx, y + dy]; else if (this.floor.canStand(x + dx, y)) this.at = [x + dx, y]; else if (this.floor.canStand(x, y + dy)) this.at = [x, y + dy]; else return false;
    return this.busy = true;
  }
  /** Pulls the room along with the pointer, by this many dots: sideways, and closer or further away. */
  private slide(dx: number, dy: number) {
    const inch = 2 * Math.tan(this.camera.fov * Math.PI / 360) * HELD / (this.zoom * this.canvas.clientHeight), aside = -dx * inch, ahead = dy * inch, c = Math.cos(this.yaw), n = Math.sin(this.yaw), steps = Math.ceil(Math.hypot(aside, ahead) / 2);
    this.way = []; this.aim = null;
    for (let i = 0; i < steps; i++) if (!this.go((-n * ahead + c * aside) / steps, (-c * ahead - n * aside) / steps)) return; // short steps, so a quick pull can't jump over a table
  }
  /** The furniture moved: a new floor, and out of the way of anything that landed here. */
  refloor(floor: Floor) { this.floor = floor; this.at = floor.near(...this.at); this.way = []; this.busy = true; }
  goTo(x: number, y: number) { this.way = this.floor.way(this.at, this.floor.near(x, y)); this.first(); }
  /** Turns to look at something. */
  face(x: number, y: number, z: number, atOnce: boolean) {
    const dx = x - this.at[0], dz = z - this.at[1], spin = Math.atan2(-dx, -dz) - this.yaw;
    this.aim = { yaw: this.yaw + Math.atan2(Math.sin(spin), Math.cos(spin)), tilt: Math.atan2(y - EYES, Math.hypot(dx, dz)) }; this.drift = { yaw: 0, tilt: 0 };
    if (atOnce) { this.yaw = this.aim.yaw; this.tilt = this.aim.tilt; this.aim = null; this.busy = true; }
  }
  private aim: { yaw: number; tilt: number } | null = null;
  get spot(): { at: Point; yaw: number } { return { at: this.at, yaw: this.yaw }; }
  private place() {
    this.camera.position.set(this.at[0], EYES, this.at[1]); this.camera.rotation.set(this.tilt, this.yaw, 0, 'YXZ'); this.camera.updateMatrixWorld();
  }
  /** Moves on by `ms`. Says whether anything changed. */
  step(ms: number): boolean {
    const s = Math.min(ms, 100) / 1000;
    let moved = this.busy;
    this.busy = false;
    if (!this.fingers.size && Math.hypot(this.drift.yaw, this.drift.tilt) > .0004) { const keep = Math.exp(-s * 7); this.turn(this.drift.yaw * s * 45, this.drift.tilt * s * 45); this.drift.yaw *= keep; this.drift.tilt *= keep; moved = true; }
    if (this.aim) { const { yaw, tilt } = this.aim, k = 1 - Math.exp(-s * 7); this.yaw += (yaw - this.yaw) * k; this.tilt += (tilt - this.tilt) * k; if (Math.hypot(yaw - this.yaw, tilt - this.tilt) < .002) this.aim = null; moved = true; }
    const ahead = +this.keys.has('ahead') - +this.keys.has('back'), aside = +this.keys.has('right') - +this.keys.has('left'), spin = +this.keys.has('spinLeft') - +this.keys.has('spinRight');
    if (spin) { this.turn(spin * s * 1.5 * this.zoom, 0); moved = true; }
    if (ahead || aside) { const l = STROLL * s / Math.hypot(ahead, aside), c = Math.cos(this.yaw), n = Math.sin(this.yaw); if (this.go((-n * ahead + c * aside) * l, (-c * ahead - n * aside) * l)) moved = true; }
    let left = STROLL * 1.35 * s;
    while (this.way.length && left > 0) {
      const [x, y] = this.way[0]!, dx = x - this.at[0], dy = y - this.at[1], d = Math.hypot(dx, dy);
      if (d <= left) { this.at = this.way.shift()!; left -= d; } else { this.at = [this.at[0] + dx / d * left, this.at[1] + dy / d * left]; left = 0; }
      moved = true;
    }
    if (moved) this.place();
    return moved;
  }
}
const KEYS: Record<string, string> = { KeyW: 'ahead', ArrowUp: 'ahead', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right', ArrowLeft: 'spinLeft', ArrowRight: 'spinRight', KeyQ: 'spinLeft', KeyE: 'spinRight' };

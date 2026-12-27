// Walls, floor, ceiling, windows and the built-in pieces, straight from the plan. Only faces that a room can see are made.
import * as THREE from 'three';
import type { Apartment, Door, Fixed, Rect, Wall } from '../plan/types.ts';
import { fbm } from './noise.ts';
import { box, geometry, rod, solid, turned } from './shapes.ts';
import type { MaterialName } from './styles.ts';

export const WALL = 8; // outside walls, estimate
export const CEILING = 108, SILL = 30, HEAD = 84, DOOR = 80, OPENING = 88; // common heights in US apartments, estimates
const STEP = 4; // inches between the corners where light is stored

type Kind = 'out' | 'room' | 'open' | 'door' | 'window' | 'wall';
const inside = (x: number, y: number, r: Rect) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
function kindAt(a: Apartment, x: number, y: number): Kind {
  if (a.rooms.some(r => inside(x, y, r.rect))) return 'room';
  if (a.openings.some(r => inside(x, y, r))) return 'open';
  if (a.doors.some(d => inside(x, y, d.gap))) return 'door';
  if (a.windows.some(r => inside(x, y, r))) return 'window';
  return a.rooms.some(({ rect: r }) => x > r.x - WALL && x < r.x + r.w + WALL && y > r.y - WALL && y < r.y + r.h + WALL) ? 'wall' : 'out';
}
const isSolid = (k: Kind, y: number) => k === 'wall' || (k === 'window' && (y < SILL || y > HEAD)) || (k === 'door' && y > DOOR) || (k === 'open' && y > OPENING);

class Faces { // flat faces cut into a grid, all with one material
  private position: number[] = []; private normal: number[] = []; private uv: number[] = []; private index: number[] = [];
  private readonly size: number; private readonly step: number;
  constructor(size: number, step: number) { this.size = size; this.step = step; }
  /** From a corner along two edges. The face looks along `n`. */
  add(at: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, n: THREE.Vector3) {
    const nu = Math.max(1, Math.round(u.length() / this.step)), nv = Math.max(1, Math.round(v.length() / this.step)), base = this.position.length / 3;
    const flip = u.clone().cross(v).dot(n) < 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at.clone().addScaledVector(u, i / nu).addScaledVector(v, j / nv);
      this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z);
      this.uv.push(...(n.y ? [p.x / this.size, p.z / this.size] : n.x ? [p.z / this.size, p.y / this.size] : [p.x / this.size, p.y / this.size]) as [number, number]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) this.index.push(a, c, b, b, c, d); else this.index.push(a, b, c, b, d, c);
    }
  }
  mesh(m: MaterialName) { return solid(geometry(this.position, this.uv, this.index, this.normal), m); }
}
/** Which side of a window is outdoors: -1 for left or up, 1 for right or down. */
export function outdoors(a: Apartment, w: Rect): -1 | 1 {
  const x = w.x + w.w / 2, y = w.y + w.h / 2, up = w.w < w.h;
  return a.rooms.some(({ rect: r }) => up ? Math.abs(r.x - w.x - w.w) < 1 && y > r.y && y < r.y + r.h : Math.abs(r.y - w.y - w.h) < 1 && x > r.x && x < r.x + r.w) ? -1 : 1;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The plan cut along every edge in it, and what each piece is. */
function cut(a: Apartment) {
  const xs = new Set<number>(), ys = new Set<number>();
  for (const r of [...a.rooms.map(q => q.rect), ...a.openings, ...a.doors.map(d => d.gap), ...a.windows]) { xs.add(r.x); xs.add(r.x + r.w); ys.add(r.y); ys.add(r.y + r.h); }
  for (const { rect: r } of a.rooms) { xs.add(r.x - WALL); xs.add(r.x + r.w + WALL); ys.add(r.y - WALL); ys.add(r.y + r.h + WALL); }
  const X = [...xs].sort((p, q) => p - q), Y = [...ys].sort((p, q) => p - q);
  const cell = (i: number, j: number): Kind => i < 0 || j < 0 || i >= X.length - 1 || j >= Y.length - 1 ? 'out' : kindAt(a, (X[i]! + X[i + 1]!) / 2, (Y[j]! + Y[j + 1]!) / 2);
  return { X, Y, cell };
}
export function shell(a: Apartment): THREE.Group {
  const group = new THREE.Group(), { X, Y, cell } = cut(a), levels = [0, SILL, DOOR, HEAD, OPENING, CEILING];
  const walls = new Faces(70, STEP), floor = new Faces(56, 3), ceiling = new Faces(70, 6), trim = new Faces(24, 8);
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const k = cell(i, j), x = X[i]!, y = Y[j]!, w = X[i + 1]! - x, d = Y[j + 1]! - y;
    if (k === 'wall') continue;
    if (k !== 'window') { floor.add(V(x, 0, y), V(w, 0, 0), V(0, 0, d), V(0, 1, 0)); if (k === 'room') ceiling.add(V(x, CEILING, y), V(w, 0, 0), V(0, 0, d), V(0, -1, 0)); }
    if (k === 'door') walls.add(V(x, DOOR, y), V(w, 0, 0), V(0, 0, d), V(0, -1, 0));
    if (k === 'open') walls.add(V(x, OPENING, y), V(w, 0, 0), V(0, 0, d), V(0, -1, 0));
    if (k === 'window') { walls.add(V(x, HEAD, y), V(w, 0, 0), V(0, 0, d), V(0, -1, 0)); walls.add(V(x, SILL, y), V(w, 0, 0), V(0, 0, d), V(0, 1, 0)); }
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const beside = cell(i + di, j + dj);
      if (beside === 'out') continue;
      for (let l = 0; l < levels.length - 1; l++) {
        const low = levels[l]!, high = levels[l + 1]!, mid = (low + high) / 2;
        if (isSolid(k, mid) || !isSolid(beside, mid)) continue;
        const from = di ? V(di < 0 ? x : x + w, low, y) : V(x, low, dj < 0 ? y : y + d);
        walls.add(from, di ? V(0, 0, d) : V(w, 0, 0), V(0, high - low, 0), V(-di, 0, -dj));
      }
      if (k === 'room' && isSolid(beside, 2) && a.rooms.find(r => inside(x + w / 2, y + d / 2, r.rect))?.kind !== 'bath') {
        const out = .6, front = di ? V((di < 0 ? x : x + w) - di * out, 0, y) : V(x, 0, (dj < 0 ? y : y + d) - dj * out), along = di ? V(0, 0, d) : V(w, 0, 0);
        trim.add(front, along, V(0, 4, 0), V(-di, 0, -dj));
        trim.add(front.clone().setY(4), along, V(di * out, 0, dj * out), V(0, 1, 0));
      }
    }
  }
  group.add(walls.mesh('wall'), floor.mesh('floor'), ceiling.mesh('ceiling'), trim.mesh('trim'));
  for (const r of a.rooms) if (r.kind === 'bath') group.add(box(r.rect.w, .3, r.rect.h, 'tile', r.rect.x + r.rect.w / 2, 0, r.rect.y + r.rect.h / 2, { r: .05, step: 5 }));
  for (const w of a.windows) group.add(windowFrame(w, outdoors(a, w)));
  for (const f of a.fixed) group.add(...builtIn(f));
  for (const d of a.doors) { // the way in is shut, the others stand open a hair short of the wall
    const t = d.entry ? 0 : 88 * Math.PI / 180, dir = [d.closed[0] * Math.cos(t) + d.open[0] * Math.sin(t), d.closed[1] * Math.cos(t) + d.open[1] * Math.sin(t)] as const;
    const leaf = box(d.width - .6, 79, 1.5, 'trim', d.hinge[0] + dir[0] * d.width / 2, .3, d.hinge[1] + dir[1] * d.width / 2, { r: .1, step: 8 });
    leaf.rotation.y = -Math.atan2(dir[1], dir[0]);
    group.add(leaf);
    if (d.entry) group.add(frontDoor(d));
  }
  return group;
}

/** The walls and roof as thick blocks behind the faces people see. They keep the sun out of the seams. */
export function blocks(a: Apartment): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], { X, Y, cell } = cut(a), gap = 1.5; // the gap keeps them off the faces people see
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { if (x1 - x0 > .1 && y1 - y0 > .1 && z1 - z0 > .1) out.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const k = cell(i, j);
    if (k === 'out') continue;
    add(X[i]!, X[i + 1]!, CEILING + gap, CEILING + 6, Y[j]!, Y[j + 1]!); add(X[i]!, X[i + 1]!, -8, -gap, Y[j]!, Y[j + 1]!);
    if (k !== 'wall' && k !== 'window' && k !== 'door') continue;
    // back off only from what people can see: a room, or the opening in this wall
    const by = (q: Kind) => q === k || q === 'out' ? 0 : q === 'wall' ? (k === 'wall' ? 0 : -gap) : k === 'wall' && q !== 'room' ? 4 : gap, x0 = X[i]! + by(cell(i - 1, j)), x1 = X[i + 1]! - by(cell(i + 1, j)), z0 = Y[j]! + by(cell(i, j - 1)), z1 = Y[j + 1]! - by(cell(i, j + 1));
    if (k === 'wall') add(x0, x1, -8, CEILING + 6, z0, z1);
    if (k === 'window') { add(x0, x1, -8, SILL - 4, z0, z1); add(x0, x1, HEAD + 4, CEILING + 6, z0, z1); }
    if (k === 'door') add(x0, x1, DOOR + gap, CEILING + 6, z0, z1);
  }
  return out;
}

function windowFrame(w: Rect, out: -1 | 1): THREE.Group {
  const upright = w.w < w.h, long = upright ? w.h : w.w, g = new THREE.Group(), look = { r: .12 };
  g.add(box(long, 1.6, 3, 'trim', 0, SILL, 0, look), box(long, 1.6, 3, 'trim', 0, HEAD - 1.6, 0, look));
  for (const x of [-long / 2 + .8, 0, long / 2 - .8]) g.add(box(1.6, HEAD - SILL - 3.2, 2.6, 'trim', x, SILL + 1.6, 0, look));
  if (long > 66) for (const x of [-long / 4, long / 4]) g.add(box(.8, HEAD - SILL - 3.2, 1.4, 'trim', x, SILL + 1.6, 0, look));
  const inward = -out;
  g.add(box(long + 3, 1, 4.6, 'trim', 0, SILL - .6, inward * 3, look));
  g.position.set(w.x + w.w / 2, 0, w.y + w.h / 2);
  if (upright) g.rotation.y = Math.PI / 2;
  return g;
}

/** What makes the way in look like a door from the inside: panels, a handle, a frame round it, and something dark behind the gaps. */
function frontDoor(d: Door): THREE.Group {
  const g = new THREE.Group(), w = d.width, look = { r: .12, step: 8 };
  g.add(box(w, DOOR, .4, 'dark', w / 2, 0, -1.6, look));
  for (const [low, h] of [[8, 26], [41, 32]] as const) g.add(box(w - 11, h, .5, 'trim', w / 2, low, .85, { r: .24, step: 8 }));
  g.add(box(3, DOOR + 3, 1, 'trim', -1.5, 0, .5, look), box(3, DOOR + 3, 1, 'trim', w + 1.5, 0, .5, look), box(w + 6, 3, 1, 'trim', w / 2, DOOR, .5, look));
  g.add(rod([w - 3, 38, .7], [w - 3, 38, 2.4], .45, 'metal'), rod([w - 3, 38, 2.4], [w - 7.5, 38, 2.4], .38, 'metal'), box(1.6, 1.6, .5, 'metal', w - 3, 44, .85, { r: .2 }));
  // drawn from the hinge along x, looking into the room along z. A door hung the other way is the same in a mirror
  g.applyMatrix4(new THREE.Matrix4().makeBasis(V(d.closed[0], 0, d.closed[1]), V(0, 1, 0), V(d.open[0], 0, d.open[1])).setPosition(d.hinge[0], 0, d.hinge[1]));
  return g;
}
const TURN: Record<Wall, number> = { top: 0, left: Math.PI / 2, bottom: Math.PI, right: -Math.PI / 2 };
function builtIn({ kind, rect: r, back = 'left' }: Fixed): THREE.Object3D[] {
  const at = (m: MaterialName, h: number, low = 0, inset = 0) => box(r.w - inset, h, r.h - inset, m, r.x + r.w / 2, low, r.y + r.h / 2, { r: .2, size: 30 });
  const w = back === 'left' || back === 'right' ? r.h : r.w, d = back === 'left' || back === 'right' ? r.w : r.h, look = { r: .15, size: 30 };
  /** Built with its back at -z, then turned to its wall. */
  const facing = (...parts: THREE.Object3D[]) => { const g = new THREE.Group().add(...parts); g.position.set(r.x + r.w / 2, 0, r.y + r.h / 2); g.rotation.y = TURN[back]; return [g]; };
  const bar = (long: number, y: number, z: number, x = 0) => box(long, .5, .5, 'metal', x, y, z + 1, { r: .2 });
  switch (kind) {
    case 'counter': {
      const n = Math.max(1, Math.round(w / 19)), one = w / n;
      return facing(box(w - .4, 31, d - 2, 'dark', 0, 3.6, -.9, look), box(w - 1, 3.6, d - 4, 'dark', 0, 0, -2, look), box(w, 1.4, d + .6, 'counter', 0, 34.6, .3, look),
        ...Array.from({ length: n }, (_, i) => (i + .5) * one - w / 2).flatMap(x => [box(one - .3, 7, .8, 'wood', x, 27.3, d / 2 - .5, look), box(one - .3, 22.6, .8, 'wood', x, 4.4, d / 2 - .5, look), bar(5, 32.4, d / 2 - .1, x), bar(5, 24.6, d / 2 - .1, x)]));
    }
    case 'fridge': return facing(box(w - .8, 68, d - 2.4, 'white', 0, .5, -1.2, look), box(w - .8, 22, 2.2, 'white', 0, 1.5, d / 2 - 1.1, { r: .4 }), box(w - .8, 44.6, 2.2, 'white', 0, 23.9, d / 2 - 1.1, { r: .4 }), box(.7, 18, .8, 'steel', w / 2 - 3, 28, d / 2 + .9, { r: .25 }), box(18, .7, .8, 'steel', 0, 21, d / 2 + .9, { r: .25 }));
    case 'range': return facing(box(w, 35.9, d + 1.2, 'steel', 0, .3, .8, look), box(w - 1, .5, d - 2, 'dark', 0, 36.2, 0, { r: .1 }), box(w - 6, 13, .3, 'screen', 0, 11, d / 2 + 1.4, { r: .1 }), box(w - 5, .8, .8, 'steel', 0, 27, d / 2 + 2.7, { r: .3 }), ...[-9, -4.5, 0, 4.5, 9].map(x => rod([x, 32, d / 2 + 1.3], [x, 32, d / 2 + 2.4], .75, 'dark')), box(w, 2.4, 19, 'trim', 0, 62, 9.5 - d / 2, look), box(12, CEILING - 64.4, 11, 'trim', 0, 64.4, 5.5 - d / 2, look));
    case 'sink': return facing(box(w, .3, d, 'steel', 0, 36.1, 0, { r: .1 }), box(w - 2.4, .1, d - 2.4, 'dark', 0, 36.36, 0, { r: .04 }), rod([0, 36, -d / 2 - .6], [0, 48, -d / 2 - .6], .45, 'metal'), rod([0, 48, -d / 2 - .8], [0, 48, -d / 2 + 7], .4, 'metal'), rod([0, 48.2, -d / 2 + 6.8], [0, 46, -d / 2 + 6.8], .4, 'metal'));
    case 'tub': return [at('white', 19), at('tile', .4, 18.8, 7)];
    case 'vanity': return [at('wood', 30, 2), at('counter', 1.6, 32)];
    case 'washer': return [at('white', 38, .4, 1)];
    case 'toilet': {
      const g = new THREE.Group(), across = back === 'left' || back === 'right' ? r.h : r.w, long = back === 'left' || back === 'right' ? r.w : r.h;
      g.add(box(8, 30, across, 'white', 4 - long / 2, 0, 0, { r: 1.4 }), turned([[0, 0], [4.6, 0], [5, 6], [8, 14], [8.4, 16], [0, 16.4]], 'white', 18 - long / 2, 0, 0));
      g.position.set(r.x + r.w / 2, 0, r.y + r.h / 2); g.rotation.y = { left: 0, top: -Math.PI / 2, right: Math.PI, bottom: Math.PI / 2 }[back];
      return [g];
    }
  }
}

/** Hanging cloth, `long` wide, with folds. */
export function curtain(long: number, h: number, seed: number): THREE.Mesh {
  const nx = 120, ny = 18, position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, fold = u * long * 1.75 + fbm(u * 4 + seed, 1, 2) * 3;
    position.push((u - .5) * long * (.93 + .07 * v), h * (1 - v), Math.sin(fold) * (1 + .35 * v) + Math.sin(fold * .47 + v * 1.1 + seed) * .55);
    uv.push(u * 2.6, v * 5);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
  return solid(geometry(position, uv, index), 'curtain');
}
/** Curtains on both sides of a window, on a rod that runs past it. */
export function dressed(w: Rect, out: -1 | 1): THREE.Object3D[] {
  const upright = w.w < w.h, start = upright ? w.y : w.x, end = start + (upright ? w.h : w.w), wall = out < 0 ? (upright ? w.x + w.w : w.y + w.h) + 2.6 : (upright ? w.x : w.y) - 2.6;
  const cloths = [start - 6, end + 6].map(at => { const c = curtain(13, 93, at); if (upright) { c.position.set(wall, .6, at); c.rotation.y = Math.PI / 2; } else c.position.set(at, .6, wall); return c; });
  return [...cloths, upright ? rod([wall, 94.4, start - 14], [wall, 94.4, end + 14], .5, 'metal') : rod([start - 14, 94.4, wall], [end + 14, 94.4, wall], .5, 'metal')];
}
/** A framed picture. Its bottom edge is at y, its back is at -z. */
export function picture(w: number, h: number): THREE.Group {
  const face = new THREE.PlaneGeometry(w - 1.4, h - 1.4, 6, 4);
  return new THREE.Group().add(box(w, h, 1.2, 'wood', 0, 0, 0, { r: .1, size: 30 }), solid(face, 'art', 0, h / 2, .64));
}

// Walls, floor, ceiling, windows and the built-in pieces, straight from the plan. Only faces that a room can see are made.
import * as THREE from 'three';
import type { Apartment, Rect } from '../plan/types.ts';
import { fbm } from './noise.ts';
import { box, geometry, rod, solid, turned } from './shapes.ts';
import type { MaterialName } from './styles.ts';

export const WALL = 8; // outside walls, estimate
export const CEILING = 108, SILL = 30, HEAD = 84, DOOR = 80, OPENING = 88; // common heights in US apartments, estimates
const STEP = 4; // inches between the corners where light is stored

type Kind = 'out' | 'room' | 'open' | 'door' | 'window' | 'wall';
const inside = (x: number, y: number, r: Rect) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
function kindAt(a: Apartment, x: number, y: number): Kind {
  if (x < -WALL || y < -WALL || x > a.width + WALL || y > a.depth + WALL) return 'out';
  if (a.rooms.some(r => inside(x, y, r.rect))) return 'room';
  if (a.openings.some(r => inside(x, y, r))) return 'open';
  if (a.doors.some(d => inside(x, y, d.gap))) return 'door';
  return a.windows.some(r => inside(x, y, r)) ? 'window' : 'wall';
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
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function shell(a: Apartment): THREE.Group {
  const group = new THREE.Group(), xs = new Set([-WALL, a.width + WALL]), ys = new Set([-WALL, a.depth + WALL]);
  for (const r of [...a.rooms.map(q => q.rect), ...a.openings, ...a.doors.map(d => d.gap), ...a.windows]) { xs.add(r.x); xs.add(r.x + r.w); ys.add(r.y); ys.add(r.y + r.h); }
  const X = [...xs].sort((p, q) => p - q), Y = [...ys].sort((p, q) => p - q), levels = [0, SILL, DOOR, HEAD, OPENING, CEILING];
  const cell = (i: number, j: number): Kind => i < 0 || j < 0 || i >= X.length - 1 || j >= Y.length - 1 ? 'out' : kindAt(a, (X[i]! + X[i + 1]!) / 2, (Y[j]! + Y[j + 1]!) / 2);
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
  for (const w of a.windows) group.add(windowFrame(w));
  for (const f of a.fixed) group.add(...builtIn(f.kind, f.rect));
  for (const d of a.doors) { // the way in is shut, the others stand open a hair short of the wall
    const t = d.entry ? 0 : 88 * Math.PI / 180, dir = [d.closed[0] * Math.cos(t) + d.open[0] * Math.sin(t), d.closed[1] * Math.cos(t) + d.open[1] * Math.sin(t)] as const;
    const leaf = box(d.width - .6, 79, 1.5, 'trim', d.hinge[0] + dir[0] * d.width / 2, .3, d.hinge[1] + dir[1] * d.width / 2, { r: .1, step: 8 });
    leaf.rotation.y = -Math.atan2(dir[1], dir[0]);
    group.add(leaf);
  }
  return group;
}

/** The walls and roof as thick blocks behind the faces people see. They keep the sun out of the seams. */
export function blocks(a: Apartment): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], add = (x: number, y: number, z: number, w: number, h: number, d: number) => out.push(new THREE.BoxGeometry(w, h, d).translate(x + w / 2, y + h / 2, z + d / 2));
  const { width: w, depth: d } = a, T = 10, gap = 1.5, hole = 5; // the gaps keep them off the faces people see
  add(-T, CEILING + gap, -T, w + 2 * T, 6, d + 2 * T); add(-T, -8, -T, w + 2 * T, 8 - gap, d + 2 * T);
  const side = (upright: boolean, at: number, long: number) => {
    let from = -T;
    const block = (start: number, end: number, low: number, high: number) => { if (end > start && high > low) { if (upright) add(at, low, start, T - gap, high - low, end - start); else add(start, low, at, end - start, high - low, T - gap); } };
    for (const r of a.windows.filter(r => (upright ? r.w < r.h && (r.x < 0) === (at < 0) : r.w >= r.h && (r.y < 0) === (at < 0))).sort((p, q) => upright ? p.y - q.y : p.x - q.x)) {
      const start = upright ? r.y : r.x, end = start + (upright ? r.h : r.w);
      block(from, start - hole, -8, CEILING + 6); block(start - hole, end + hole, -8, SILL - hole); block(start - hole, end + hole, HEAD + hole, CEILING + 6);
      from = end + hole;
    }
    block(from, long + T, -8, CEILING + 6);
  };
  side(true, -T, d); side(true, w + gap, d); side(false, -T, w); side(false, d + gap, w);
  return out;
}

function windowFrame(w: Rect): THREE.Group {
  const upright = w.w < w.h, long = upright ? w.h : w.w, g = new THREE.Group(), look = { r: .12 };
  g.add(box(long, 1.6, 3, 'trim', 0, SILL, 0, look), box(long, 1.6, 3, 'trim', 0, HEAD - 1.6, 0, look));
  for (const x of [-long / 2 + .8, 0, long / 2 - .8]) g.add(box(1.6, HEAD - SILL - 3.2, 2.6, 'trim', x, SILL + 1.6, 0, look));
  if (long > 66) for (const x of [-long / 4, long / 4]) g.add(box(.8, HEAD - SILL - 3.2, 1.4, 'trim', x, SILL + 1.6, 0, look));
  const inward = (upright ? w.x : w.y) < 0 ? 1 : -1;
  g.add(box(long + 3, 1, 4.6, 'trim', 0, SILL - .6, inward * 3, look));
  g.position.set(w.x + w.w / 2, 0, w.y + w.h / 2);
  if (upright) g.rotation.y = Math.PI / 2;
  return g;
}

function builtIn(kind: Apartment['fixed'][number]['kind'], r: Rect): THREE.Object3D[] {
  const at = (m: MaterialName, h: number, low = 0, inset = 0) => box(r.w - inset, h, r.h - inset, m, r.x + r.w / 2, low, r.y + r.h / 2, { r: .2, size: 30 });
  switch (kind) {
    case 'counter': return [at('wood', 31, 3.6, 1), at('counter', 1.4, 34.6)];
    case 'fridge': return [at('white', 68, .5, .6)];
    case 'range': return [at('steel', 35.4, .4, .4), at('dark', .5, 36, 2)];
    case 'sink': return [at('steel', .3, 36.1)];
    case 'tub': return [at('white', 19), at('tile', .4, 18.8, 7)];
    case 'vanity': return [at('wood', 30, 2), at('counter', 1.6, 32)];
    case 'washer': return [at('white', 38, .4, 1)];
    case 'toilet': return [box(8, 30, r.h, 'white', r.x + 4, 0, r.y + r.h / 2, { r: 1.4 }),
      turned([[0, 0], [4.6, 0], [5, 6], [8, 14], [8.4, 16], [0, 16.4]], 'white', r.x + 18, 0, r.y + r.h / 2)];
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
export function dressed(w: Rect): THREE.Object3D[] {
  const upright = w.w < w.h, start = upright ? w.y : w.x, end = start + (upright ? w.h : w.w), wall = upright ? (w.x < 0 ? 2.6 : w.x - 2.6) : (w.y < 0 ? 2.6 : w.y - 2.6);
  const cloths = [start - 6, end + 6].map(at => { const c = curtain(13, 93, at); if (upright) { c.position.set(wall, .6, at); c.rotation.y = Math.PI / 2; } else c.position.set(at, .6, wall); return c; });
  return [...cloths, upright ? rod([wall, 94.4, start - 14], [wall, 94.4, end + 14], .5, 'metal') : rod([start - 14, 94.4, wall], [end + 14, 94.4, wall], .5, 'metal')];
}
/** A framed picture. Its bottom edge is at y, its back is at -z. */
export function picture(w: number, h: number): THREE.Group {
  const face = new THREE.PlaneGeometry(w - 1.4, h - 1.4, 6, 4);
  return new THREE.Group().add(box(w, h, 1.2, 'wood', 0, 0, 0, { r: .1, size: 30 }), solid(face, 'art', 0, h / 2, .64));
}

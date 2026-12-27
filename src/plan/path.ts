// Where a person can stand, and the way from one spot to another round the furniture.
import { chairs } from './checks.ts';
import { away, footprints, rectPolygon, type Polygon } from './geometry.ts';
import type { Apartment, Placed, Point } from './types.ts';

const CELL = 3, NEAR = 6; // inches: how fine the floor is cut, and how close a person gets to things (estimate)
// a layout is tried hundreds of times with most things in the same spots, so what each one takes of the floor is kept
const bare = new WeakMap<Apartment, Map<number, Uint8Array>>(), under = new WeakMap<Placed, Map<string, number[]>>();
const kept = <K extends object, L, V>(all: WeakMap<K, Map<L, V>>, key: K, like: L, make: () => V): V => { const of = all.get(key) ?? new Map<L, V>(); all.set(key, of); const v = of.get(like) ?? make(); of.set(like, v); return v; };
/** The cells within `room` of a shape. */
function cells(shape: Polygon, across: number, down: number, room: number): number[] {
  const xs = shape.map(p => p[0]), ys = shape.map(p => p[1]), out: number[] = [], low = (v: number) => Math.max(0, Math.floor((v - room) / CELL)), high = (v: number, most: number) => Math.min(most - 1, Math.floor((v + room) / CELL));
  for (let j = low(Math.min(...ys)); j <= high(Math.max(...ys), down); j++) for (let i = low(Math.min(...xs)); i <= high(Math.max(...xs), across); i++) if (away((i + .5) * CELL, (j + .5) * CELL, shape) <= room) out.push(j * across + i);
  return out;
}
const taken = (p: Placed, across: number, down: number, room: number) => p.piece.kind === 'rug' ? [] : kept(under, p, `${across} ${down} ${room}`, () => [...footprints(p), ...chairs(p)].flatMap(s => cells(s, across, down, room)));
/** Where a person can stand with no furniture. */
const empty = (a: Apartment, across: number, down: number, room: number) => kept(bare, a, room, () => {
  const free = new Uint8Array(across * down), open = [...a.rooms.map(r => r.rect), ...a.openings, ...a.doors.filter(d => !d.entry).map(d => d.gap)], stand = (x: number, y: number) => open.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h), d = room * .7;
  const round = [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room], [d, d], [-d, d], [d, -d], [-d, -d]] as const;
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) if (round.every(([u, v]) => stand((i + .5) * CELL + u, (j + .5) * CELL + v))) free[j * across + i] = 1;
  for (const f of a.fixed) for (const k of cells(rectPolygon(f.rect), across, down, room)) free[k] = 0;
  return free;
});
export class Floor {
  private readonly across: number; private readonly down: number; private readonly free: Uint8Array;
  /** `room` is how much a person keeps clear on each side: half the width of the path they need. */
  constructor(a: Apartment, placed: Placed[], room = NEAR) {
    this.across = Math.ceil(a.width / CELL); this.down = Math.ceil(a.depth / CELL); this.free = new Uint8Array(this.across * this.down);
    this.free.set(empty(a, this.across, this.down, room));
    for (const p of placed) for (const k of taken(p, this.across, this.down, room)) this.free[k] = 0;
  }
  private at(x: number, y: number) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= this.across || j >= this.down ? -1 : j * this.across + i; }
  canStand(x: number, y: number) { const k = this.at(x, y); return k >= 0 && this.free[k] === 1; }
  /** The closest place to stand. */
  near(x: number, y: number): Point {
    if (this.canStand(x, y)) return [x, y];
    let best: Point = [x, y], far = Infinity;
    for (let k = 0; k < this.free.length; k++) if (this.free[k]) {
      const p: Point = [(k % this.across + .5) * CELL, (Math.floor(k / this.across) + .5) * CELL], d = Math.hypot(p[0] - x, p[1] - y);
      if (d < far) { far = d; best = p; }
    }
    return best;
  }
  private straight(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5);
    for (let i = 1; i <= n; i++) if (!this.canStand(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false;
    return true;
  }
  /** Corners to walk through, the last one being `to`. Empty when there's no way. */
  way(from: Point, to: Point): Point[] {
    const a = this.near(...from), b = this.near(...to), start = this.at(...a), end = this.at(...b), back = new Int32Array(this.free.length).fill(-1), cost = new Float32Array(this.free.length).fill(Infinity);
    if (this.straight(a, b)) return [b];
    const buckets: number[][] = [[start]];
    cost[start] = 0; back[start] = start;
    for (let c = 0; c < buckets.length; c++) for (const k of buckets[c] ?? []) { // costs grouped by whole steps, so no sorting
      if (Math.floor(cost[k]!) !== c) continue;
      if (k === end) c = buckets.length;
      const i = k % this.across;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const to = k + dj * this.across + di;
        if ((!di && !dj) || i + di < 0 || i + di >= this.across || !this.free[to]) continue;
        const next = cost[k]! + Math.hypot(di, dj);
        if (next < cost[to]! - 1e-4) { cost[to] = next; back[to] = k; (buckets[Math.floor(next)] ??= []).push(to); }
      }
    }
    if (back[end]! < 0) return [];
    const cells: Point[] = [b];
    for (let k = back[end]!; k !== start; k = back[k]!) cells.unshift([(k % this.across + .5) * CELL, (Math.floor(k / this.across) + .5) * CELL]);
    const out: Point[] = [];
    let here = a;
    for (let i = 0; i < cells.length;) { let j = cells.length - 1; while (j > i && !this.straight(here, cells[j]!)) j--; here = cells[j]!; out.push(here); i = j + 1; }
    return out;
  }
}

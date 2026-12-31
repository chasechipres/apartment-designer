// Daylight for a room, measured with rays at every corner of every surface. The app adds the sharp sun itself, so it can move with the camera at rest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import type { Apartment, Rect } from '../plan/types.ts';
import type { Part } from '../scene/apartment.ts';
import { HEAD, SILL, blocks, outdoors } from '../scene/shell.ts';
import { STYLES, albedo, type Daylight, type MaterialName, type Style, type StyleId } from '../scene/styles.ts';

/** Points at the sun, in every style. */
export const SUN_FROM = [-1, .46, .5] as const;

/** Share of light that goes through thin things. */
const THIN: Partial<Record<MaterialName, number>> = { curtain: .38, leaf: .3 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** The numbers the workers fill in together: shared where that's allowed, and passed back and forth in a browser. */
export interface Tables { sun: ArrayBufferLike; window: ArrayBufferLike; now: ArrayBufferLike; next: ArrayBufferLike; bad: ArrayBufferLike }
export function tables(corners: number, styles: number, share = false): Tables {
  const make = (n: number) => share ? new SharedArrayBuffer(n) : new ArrayBuffer(n);
  return { sun: make(corners * 4), window: make(corners * 12 * styles), now: make(corners * 12 * styles), next: make(corners * 12 * styles), bad: make(corners) };
}
/** Walls, floors and ceilings are fine grids, so their light can be evened out. */
export const grids = (parts: Part[]) => Uint8Array.from(parts.flatMap(p => new Array<number>(p.geometry.getAttribute('position').count).fill(p.piece === null && ['wall', 'floor', 'ceiling'].includes(p.material) ? 1 : 0)));
export const cornersOf = (parts: Part[]) => parts.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0);

export class Bake {
  readonly corners: number;
  private readonly styles: StyleId[]; private readonly day: Daylight[]; private readonly windows: (Rect & { out: -1 | 1 })[];
  private position: Float32Array; private readonly normal: Float32Array; private index: Uint32Array;
  private readonly kind: Uint8Array; private readonly thin: number[]; private readonly lamps: { at: THREE.Vector3; r: number }[]; private readonly color: Float32Array[]; // by material
  private readonly bvh: MeshBVH; private readonly ray = new THREE.Ray(); private readonly toSun: THREE.Vector3;
  private readonly sun: Float32Array; private readonly window: Float32Array; private readonly now: Float32Array; private readonly next: Float32Array; private readonly bad: Uint8Array;

  constructor(a: Apartment, parts: Part[], styles: StyleId[], t: Tables, instead: Partial<Style['paint']> = {}) {
    this.styles = styles; this.day = styles.map(s => STYLES[s].light); this.windows = a.windows.map(w => ({ ...w, out: outdoors(a, w) })); this.toSun = new THREE.Vector3(...SUN_FROM).normalize();
    const n = this.corners = cornersOf(parts), names = [...new Set(parts.map(p => p.material))];
    this.position = new Float32Array(n * 3); this.normal = new Float32Array(n * 3); this.kind = new Uint8Array(n);
    this.index = new Uint32Array(parts.reduce((s, p) => s + p.geometry.index!.count, 0));
    let v = 0, i = 0;
    for (const p of parts) {
      const count = p.geometry.getAttribute('position').count, index = p.geometry.index!.array;
      this.position.set(p.geometry.getAttribute('position').array, v * 3); this.normal.set(p.geometry.getAttribute('normal').array, v * 3); this.kind.fill(names.indexOf(p.material), v, v + count);
      for (let k = 0; k < index.length; k++) this.index[i++] = index[k]! + v;
      v += count;
    }
    this.thin = names.map(m => THIN[m] ?? 0); this.lamps = parts.filter(p => p.material === 'lantern').map(p => { p.geometry.computeBoundingSphere(); const { center, radius } = p.geometry.boundingSphere!; return { at: center, r: radius }; });
    this.color = styles.map(s => new Float32Array(names.flatMap(m => albedo(STYLES[s], m, instead))));
    // the walls' outsides only stop light, so they come after everything that is kept
    const wall = mergeGeometries(blocks(a))!, w = wall.getAttribute('position').array, extra = wall.index!.array, all = new Float32Array(this.position.length + w.length), index = new Uint32Array(this.index.length + extra.length);
    all.set(this.position); all.set(w, n * 3); this.position = all; index.set(this.index); extra.forEach((k, j) => { index[this.index.length + j] = k + n; }); this.index = index;
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.position, 3)).setIndex(new THREE.BufferAttribute(this.index, 1));
    this.bvh = new MeshBVH(g, { targetLeafSize: 6 } as never);
    this.sun = new Float32Array(t.sun); this.window = new Float32Array(t.window); this.now = new Float32Array(t.now); this.next = new Float32Array(t.next); this.bad = new Uint8Array(t.bad);
  }

  private blocked(far: number) { return this.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, far) !== null; }
  private from(v: number, side: number) {
    const { position: p, normal: n } = this, k = v * 3, lift = .06 * side;
    this.ray.origin.set(p[k]! + n[k]! * lift, p[k + 1]! + n[k + 1]! * lift, p[k + 2]! + n[k + 2]! * lift);
  }

  /** Straight from the sun, the lamps and the sky in the windows, for corners `a` up to `b`. */
  direct(a: number, b: number, across = 6) {
    const { ray, normal, toSun, day, corners } = this, d = ray.direction, sum = new Float64Array(day.length * 3), away = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3();
    for (let v = a; v < b; v++) {
      const nx = normal[v * 3]!, ny = normal[v * 3 + 1]!, nz = normal[v * 3 + 2]!, thin = this.thin[this.kind[v]!]!;
      const lit = nx * toSun.x + ny * toSun.y + nz * toSun.z, share = lit > 0 ? 1 - thin : thin;
      let sun = 0;
      sum.fill(0);
      if (share > 0) { this.from(v, Math.sign(lit)); d.copy(toSun); if (!this.blocked(Infinity)) sun = Math.abs(lit) * share; }
      this.sun[v] = sun;
      for (const w of this.windows) {
        const upright = w.w < w.h, long = upright ? w.h : w.w, area = long * (HEAD - SILL) / (across * across);
        for (let s = 0; s < across * across; s++) {
          const jitter = (v * .618034 + s * .381966) % 1, along = ((s % across) + jitter) / across, up = (Math.floor(s / across) + (jitter * 7.13) % 1) / across;
          const wx = upright ? (w.out < 0 ? w.x : w.x + w.w) : w.x + along * long, wz = upright ? w.y + along * long : (w.out < 0 ? w.y : w.y + w.h), wy = SILL + up * (HEAD - SILL);
          const px = this.position[v * 3]!, py = this.position[v * 3 + 1]!, pz = this.position[v * 3 + 2]!;
          let dx = wx - px, dy = wy - py, dz = wz - pz;
          const far = Math.hypot(dx, dy, dz) || 1;
          dx /= far; dy /= far; dz /= far;
          const face = nx * dx + ny * dy + nz * dz, part = face > 0 ? 1 - thin : thin, out = Math.abs(upright ? dx : dz);
          if (part <= 0 || out < 1e-3) continue;
          this.from(v, Math.sign(face)); d.set(dx, dy, dz);
          if (this.blocked(far)) continue;
          const e = Math.abs(face) * part * out * area / Math.max(far * far, 36), sky = Math.min(1, Math.max(0, (dy + .12) / .3)), high = .85 + .15 * Math.min(1, Math.max(0, dy * 2));
          for (let i = 0; i < day.length; i++) { const { sky: s, ground: g } = day[i]!; sum[i * 3]! += e * (g[0] + (s[0] * high - g[0]) * sky); sum[i * 3 + 1]! += e * (g[1] + (s[1] - g[1]) * sky); sum[i * 3 + 2]! += e * (g[2] + (s[2] - g[2]) * sky); }
        }
      }
      if (across) for (const { at, r } of this.lamps) {
        away.set(at.x - this.position[v * 3]!, at.y - this.position[v * 3 + 1]!, at.z - this.position[v * 3 + 2]!);
        const far = away.length();
        if (far < r * 1.1) continue; // on the paper itself
        side.set(-away.z, 0, away.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); over.crossVectors(away, side).normalize();
        for (let s = 0, n = across * across; s < n; s++) {
          const out = r * Math.sqrt((s + .5) / n), turn = s * GOLDEN + v; // spread over the lamp's round face
          d.copy(away).addScaledVector(side, out * Math.cos(turn)).addScaledVector(over, out * Math.sin(turn));
          const reach = d.length() - Math.sqrt(r * r - out * out) - .5, face = d.normalize().dot(ray.origin.set(nx, ny, nz)), part = face > 0 ? 1 - thin : thin;
          if (part <= 0) continue;
          this.from(v, Math.sign(face));
          if (this.blocked(reach)) continue;
          for (let i = 0; i < day.length; i++) for (let c = 0; c < 3; c++) sum[i * 3 + c]! += day[i]!.lamp[c]! * Math.PI * r * r / (far * far) * Math.abs(face) * part / n;
        }
      }
      for (let i = 0; i < day.length; i++) for (let c = 0; c < 3; c++) this.window[(i * corners + v) * 3 + c] = sum[i * 3 + c]!;
    }
  }

  /** One more bounce, from what the last one left. */
  gather(a: number, b: number, rays: number, pass: number) {
    const { ray, normal, position, index, corners } = this, d = ray.direction, styles = this.styles.length, sum = new Float64Array(styles * 3), n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
    for (let v = a; v < b; v++) {
      n.fromArray(normal, v * 3); sum.fill(0);
      t1.set(Math.abs(n.x) > .7 ? 0 : 1, Math.abs(n.x) > .7 ? 1 : 0, 0).cross(n).normalize(); t2.crossVectors(n, t1);
      const thin = this.thin[this.kind[v]!]!, turn = ((v * .7548777 + pass * .5698403) % 1) * 6.2831853, shift = (v * .5698403 + pass * .3819) % 1;
      let behind = 0;
      for (let i = 0; i < rays; i++) {
        const u = (i + shift) / rays, phi = i * GOLDEN + turn, r = Math.sqrt(u), up = Math.sqrt(1 - u), side = thin && (i * .618034) % 1 < thin ? -1 : 1, x = r * Math.cos(phi), y = r * Math.sin(phi);
        d.set(n.x * up * side + t1.x * x + t2.x * y, n.y * up * side + t1.y * x + t2.y * y, n.z * up * side + t1.z * x + t2.z * y);
        this.from(v, side);
        const hit = this.bvh.raycastFirst(ray, THREE.DoubleSide);
        if (!hit) continue;
        const f = hit.faceIndex! * 3, A = index[f]!, B = index[f + 1]!, C = index[f + 2]!, m = this.kind[A] ?? 0, face = hit.face!.normal;
        if ((A >= corners || !this.thin[m]) && face.dot(d) > 0) { behind++; continue; }
        if (A >= corners) continue; // the outside of a wall
        // where in the triangle, on the two axes that see it best
        const ax = Math.abs(face.x), ay = Math.abs(face.y), az = Math.abs(face.z), p0 = ax > ay && ax > az ? 1 : 0, p1 = ax > ay && ax > az ? 2 : ay > az ? 2 : 1;
        const h0 = hit.point.getComponent(p0), h1 = hit.point.getComponent(p1), a0 = position[A * 3 + p0]!, a1 = position[A * 3 + p1]!, e0 = position[B * 3 + p0]! - a0, e1 = position[B * 3 + p1]! - a1, g0 = position[C * 3 + p0]! - a0, g1 = position[C * 3 + p1]! - a1;
        const det = e0 * g1 - e1 * g0 || 1e-9, wb = ((h0 - a0) * g1 - (h1 - a1) * g0) / det, wc = (e0 * (h1 - a1) - e1 * (h0 - a0)) / det, wa = 1 - wb - wc;
        const sun = this.sun[A]! * wa + this.sun[B]! * wb + this.sun[C]! * wc;
        for (let c = 0; c < 3; c++) {
          for (let s = 0; s < styles; s++) {
            const day = this.day[s]!, o = s * corners * 3 + c, first = sun * day.sun[c]! + this.window[o + A * 3]! * wa + this.window[o + B * 3]! * wb + this.window[o + C * 3]! * wc, more = this.now[o + A * 3]! * wa + this.now[o + B * 3]! * wb + this.now[o + C * 3]! * wc;
            sum[s * 3 + c]! += (first + more) * this.color[s]![m * 3 + c]!;
          }
        }
      }
      this.bad[v] = behind > rays * .22 ? 1 : 0;
      for (let s = 0; s < styles; s++) for (let c = 0; c < 3; c++) this.next[(s * corners + v) * 3 + c] = sum[s * 3 + c]! / rays;
    }
  }

  /** Corners stuck inside something take the light of the corners beside them. Then the new bounce becomes the current one. */
  settle(rounds = 6) {
    const { index, bad, corners } = this, lists = [this.window, this.next].flatMap(all => this.styles.map((_, s) => all.subarray(s * corners * 3, (s + 1) * corners * 3))), open = Uint8Array.from(bad);
    for (let round = 0; round < rounds; round++) {
      const sums = new Map<number, number[]>();
      for (let f = 0; f < index.length; f += 3) for (let e = 0; e < 3; e++) {
        const p = index[f + e]!, q = index[f + (e + 1) % 3]!;
        if (p >= corners) continue;
        for (const [x, y] of [[p, q], [q, p]] as const) if (open[x] && !open[y]) {
          let s = sums.get(x);
          if (!s) sums.set(x, s = new Array<number>(1 + lists.length * 3).fill(0));
          s[0]!++;
          for (let l = 0; l < lists.length; l++) for (let c = 0; c < 3; c++) s[1 + l * 3 + c]! += lists[l]![y * 3 + c]!;
        }
      }
      if (!sums.size) break;
      for (const [x, s] of sums) { open[x] = 0; for (let l = 0; l < lists.length; l++) for (let c = 0; c < 3; c++) lists[l]![x * 3 + c] = s[1 + l * 3 + c]! / s[0]!; }
    }
    // whole bits with every corner inside something, like the end of a rail in a chair's leg, take the closest light instead
    const p = this.position, size = 5, cell = (x: number, y: number, z: number) => `${Math.floor(x / size)},${Math.floor(y / size)},${Math.floor(z / size)}`, near = new Map<string, number[]>();
    if (open.includes(1)) for (let v = 0; v < corners; v++) if (!open[v]) { const k = cell(p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!); const l = near.get(k); if (l) l.push(v); else near.set(k, [v]); }
    for (let v = 0; v < corners; v++) if (open[v]) {
      const x = p[v * 3]!, y = p[v * 3 + 1]!, z = p[v * 3 + 2]!;
      let best = -1, far = Infinity;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const o of near.get(cell(x + i * size, y + j * size, z + k * size)) ?? []) {
        const d = Math.hypot(p[o * 3]! - x, p[o * 3 + 1]! - y, p[o * 3 + 2]! - z) + (this.kind[o] === this.kind[v] ? 0 : 1);
        if (d < far) { far = d; best = o; }
      }
      if (best >= 0) for (const l of lists) for (let c = 0; c < 3; c++) l[v * 3 + c] = l[best * 3 + c]!;
    }
    this.now.set(this.next);
  }

  /**
   * Lights only some corners, in a room whose other corners are lit already: `lit` holds what they have, for one style.
   * Returns light for the corners in `which`, three numbers each.
   */
  touch(lit: Float32Array, all: Uint32Array, share: [number, number] = [0, 1], passes = [16, 80]): Float32Array {
    const which = all.filter((_, i) => i % share[1] === share[0]); // the first pass does them all, since the second one sees them
    const mine = new Uint8Array(this.corners);
    for (const v of all) mine[v] = 1;
    this.now.set(lit); this.window.fill(0); this.bad.fill(0);
    for (let v = 0; v < this.corners; v++) this.direct(v, v + 1, mine[v] ? 3 : 0);
    for (const v of all) for (let c = 0; c < 3; c++) this.now[v * 3 + c] = Math.max(0, lit[v * 3 + c]! - this.window[v * 3 + c]!);
    for (const [i, rays] of passes.entries()) {
      this.next.set(this.now);
      for (const v of i ? which : all) this.gather(v, v + 1, rays, i + 1);
      this.settle();
    }
    const out = new Float32Array(which.length * 3);
    which.forEach((v, i) => { const through = this.thin[this.kind[v]!]! ? this.sun[v]! * .5 : 0; for (let c = 0; c < 3; c++) out[i * 3 + c] = this.window[v * 3 + c]! + this.now[v * 3 + c]! + through * this.day[0]!.sun[c]!; });
    return out;
  }

  /** Evens out the speckle on walls, floors and ceilings, which are fine grids. Grids that touch count as one. */
  smooth(flat: Uint8Array, rounds: number) {
    const { index, corners, position: p, normal: n } = this, one = new Int32Array(corners), seen = new Map<string, number>(), pairs: number[] = [];
    for (let v = 0; v < corners; v++) if (flat[v]) { const k = [0, 1, 2].map(c => `${Math.round(p[v * 3 + c]! * 20)},${Math.round(n[v * 3 + c]!)}`).join(); one[v] = seen.get(k) ?? v; if (one[v] === v) seen.set(k, v); }
    for (let f = 0; f < index.length; f += 3) for (let e = 0; e < 3; e++) { const x = index[f + e]!; if (x < corners && flat[x]) pairs.push(one[x]!, one[index[f + (e + 1) % 3]!]!); }
    for (const list of [this.window, this.now].flatMap(all => this.styles.map((_, s) => all.subarray(s * corners * 3, (s + 1) * corners * 3)))) {
      for (let round = 0; round < rounds; round++) {
        const sum = new Float32Array(corners * 3), count = new Uint8Array(corners);
        for (let i = 0; i < pairs.length; i += 2) { const x = pairs[i]!, y = pairs[i + 1]!; count[x]!++; for (let c = 0; c < 3; c++) sum[x * 3 + c]! += list[y * 3 + c]!; }
        for (let v = 0; v < corners; v++) if (count[v]) for (let c = 0; c < 3; c++) list[v * 3 + c] = list[v * 3 + c]! * .4 + sum[v * 3 + c]! / count[v]! * .6;
      }
      for (let v = 0; v < corners; v++) if (flat[v]) for (let c = 0; c < 3; c++) list[v * 3 + c] = list[one[v]! * 3 + c]!;
    }
  }

  /** What the app needs for one style: everything but the sharp sun, four bytes a corner, with a shared exponent. */
  pack(style: number): Uint8Array {
    const out = new Uint8Array(this.corners * 4);
    for (let v = 0; v < this.corners; v++) {
      const through = this.thin[this.kind[v]!]! ? this.sun[v]! : 0, c = [0, 1, 2].map(k => Math.max(0, this.window[(style * this.corners + v) * 3 + k]! + this.now[(style * this.corners + v) * 3 + k]! + through * this.day[style]!.sun[k]! * .5));
      const top = Math.max(c[0]!, c[1]!, c[2]!, 1e-6), e = Math.ceil(Math.log2(top) + 1e-9), scale = 255 / 2 ** e;
      out.set([Math.round(c[0]! * scale), Math.round(c[1]! * scale), Math.round(c[2]! * scale), e + 128], v * 4);
    }
    return out;
  }
}
/** Undoes `pack`. */
export function unpack(bytes: Uint8Array): Float32Array {
  const out = new Float32Array(bytes.length / 4 * 3);
  for (let v = 0, o = 0; v < bytes.length; v += 4) { const s = 2 ** (bytes[v + 3]! - 128) / 255; out[o++] = bytes[v]! * s; out[o++] = bytes[v + 1]! * s; out[o++] = bytes[v + 2]! * s; }
  return out;
}
/** Evens out the speckle in light from few rays: each corner in `which` moves toward its neighbors that face the same way. Changes `lit`. */
export function even(parts: Part[], lit: Float32Array, which: Uint32Array, rounds = 4) {
  const start: number[] = [], mine = new Map<number, number>(), one = new Map<string, number>(), pairs: number[] = [];
  let total = 0;
  for (const p of parts) { start.push(total); total += p.geometry.getAttribute('position').count; }
  let part = 0;
  const facing = new Float32Array(which.length * 3);
  for (const v of which) { // corners at one spot that face one way count as one
    while (v >= (start[part + 1] ?? total)) part++;
    const g = parts[part]!.geometry, i = v - start[part]!, at = g.getAttribute('position'), n = g.getAttribute('normal'), k = `${part} ${Math.round(at.getX(i) * 20)},${Math.round(at.getY(i) * 20)},${Math.round(at.getZ(i) * 20)} ${Math.round(n.getX(i) * 2)},${Math.round(n.getY(i) * 2)},${Math.round(n.getZ(i) * 2)}`, seen = one.get(k) ?? one.size;
    one.set(k, seen); mine.set(v, seen); facing.set([n.getX(i), n.getY(i), n.getZ(i)], seen * 3);
  }
  const count = one.size, sum = new Float32Array(count * 3), n = new Float32Array(count), now = new Float32Array(count * 3);
  for (const [v, k] of mine) { n[k]!++; for (let c = 0; c < 3; c++) now[k * 3 + c] = now[k * 3 + c]! + lit[v * 3 + c]!; }
  for (let k = 0; k < count; k++) for (let c = 0; c < 3; c++) now[k * 3 + c] = now[k * 3 + c]! / n[k]!;
  parts.forEach((p, i) => {
    const index = p.geometry.index!;
    for (let f = 0; f < index.count; f += 3) for (let e = 0; e < 3; e++) {
      const a = mine.get(start[i]! + index.getX(f + e)), b = mine.get(start[i]! + index.getX(f + (e + 1) % 3));
      if (a !== undefined && b !== undefined && a !== b && facing[a * 3]! * facing[b * 3]! + facing[a * 3 + 1]! * facing[b * 3 + 1]! + facing[a * 3 + 2]! * facing[b * 3 + 2]! > .8) pairs.push(a, b);
    }
  });
  for (let round = 0; round < rounds; round++) {
    sum.fill(0); n.fill(0);
    for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i]!, b = pairs[i + 1]!; n[a]!++; n[b]!++; for (let c = 0; c < 3; c++) { sum[a * 3 + c] = sum[a * 3 + c]! + now[b * 3 + c]!; sum[b * 3 + c] = sum[b * 3 + c]! + now[a * 3 + c]!; } }
    for (let k = 0; k < count; k++) if (n[k]) for (let c = 0; c < 3; c++) now[k * 3 + c] = now[k * 3 + c]! * .4 + sum[k * 3 + c]! / n[k]! * .6;
  }
  for (const [v, k] of mine) for (let c = 0; c < 3; c++) lit[v * 3 + c] = now[k * 3 + c]!;
}

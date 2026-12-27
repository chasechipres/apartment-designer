// The light a piece gets for the first moments, until the real one is measured: fitting for its shape, so its cushions and edges show.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';
import { away, footprints, type Polygon } from '../plan/geometry.ts';
import type { Apartment, PieceKind, Placed } from '../plan/types.ts';
import type { Part } from '../scene/apartment.ts';
import { HEAD, SILL } from '../scene/shell.ts';

export type Light = Map<string, Float32Array>;
export const key = (piece: number | null, material: string) => `${piece ?? ''} ${material}`;
const RAYS = 10, NEAR = 26, GOLDEN = Math.PI * (3 - Math.sqrt(5)); // things closer than that many inches take light away. Both by eye

/** How open each corner of a piece is to the room, from 0 to 1. The floor counts as something in the way. */
function openness(parts: Part[]): Float32Array[] {
  const all = mergeGeometries(parts.map(p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p.geometry.getAttribute('position').clone()); g.setIndex(p.geometry.index!.clone()); return g; }))!;
  const bvh = new MeshBVH(all, { targetLeafSize: 6 } as never), ray = new THREE.Ray(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  return parts.map(({ geometry: g }) => {
    const at = g.getAttribute('position'), normal = g.getAttribute('normal'), spots = new Map<string, number>(), out = new Float32Array(at.count), covered = new Uint8Array(at.count);
    for (let v = 0; v < at.count; v++) {
      n.fromBufferAttribute(normal, v);
      const spot = [at.getX(v), at.getY(v), at.getZ(v), n.x * 2, n.y * 2, n.z * 2].map(Math.round).join(), seen = spots.get(spot); // corners this close get the same
      if (seen !== undefined) { out[v] = out[seen]!; covered[v] = covered[seen]!; continue; }
      a.set(Math.abs(n.x) > .7 ? 0 : 1, Math.abs(n.x) > .7 ? 1 : 0, 0).cross(n).normalize(); b.crossVectors(n, a);
      ray.origin.fromBufferAttribute(at, v).addScaledVector(n, .06);
      let open = 0, close = 0;
      for (let i = 0; i < RAYS; i++) {
        const u = (i + .5) / RAYS, r = Math.sqrt(u), turn = i * GOLDEN;
        ray.direction.copy(n).multiplyScalar(Math.sqrt(1 - u)).addScaledVector(a, r * Math.cos(turn)).addScaledVector(b, r * Math.sin(turn));
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, NEAR)?.distance ?? NEAR, floor = ray.direction.y < 0 ? ray.origin.y / -ray.direction.y : NEAR;
        if (hit < 1.5) close++;
        open += Math.min(1, hit / NEAR, .25 + .75 * floor / NEAR);
      }
      out[v] = open / RAYS; covered[v] = close > RAYS * .4 ? 1 : 0; spots.set(spot, v);
    }
    uncover(g.index!.array, out, covered);
    return out;
  });
}

/** Corners with something right on top of them, like a knob on a door, take after the corners beside them. Otherwise the whole door gets dark. */
function uncover(index: ArrayLike<number>, open: Float32Array, covered: Uint8Array) {
  for (let round = 0; round < 6; round++) {
    const beside = new Map<number, [sum: number, n: number]>();
    for (let f = 0; f < index.length; f += 3) for (let e = 0; e < 3; e++) for (const [x, y] of [[index[f + e]!, index[f + (e + 1) % 3]!], [index[f + (e + 1) % 3]!, index[f + e]!]] as const) if (covered[x] && !covered[y]) { const b = beside.get(x) ?? [0, 0]; beside.set(x, [b[0] + open[y]!, b[1] + 1]); }
    if (!beside.size) return;
    for (const [v, [sum, n]] of beside) { open[v] = sum / n; covered[v] = 0; }
  }
}

const kept = new Map<string, Float32Array[]>();
/** Light for one piece, about as bright and as warm as `like`, which is light on the same material elsewhere. */
export function shaped(apartment: Apartment, placed: Placed, parts: Part[], like: (p: Part) => ArrayLike<number>): Float32Array[] {
  const name = JSON.stringify(placed.piece), open = kept.get(name) ?? openness(parts); // the same wherever it stands
  kept.delete(name); kept.set(name, open);
  if (kept.size > 30) kept.delete(kept.keys().next().value!);
  return parts.map((p, k) => {
    const at = p.geometry.getAttribute('position'), n = p.geometry.getAttribute('normal'), shape = new Float32Array(at.count), usual = [0, 1, 2].map(c => mean(Array.from(like(p)).filter((_, i) => i % 3 === c)));
    for (let v = 0; v < at.count; v++) {
      let sky = 0;
      for (const w of apartment.windows) {
        const x = w.x + w.w / 2 - at.getX(v), y = (SILL + HEAD) / 2 - at.getY(v), z = w.y + w.h / 2 - at.getZ(v), far = Math.hypot(x, y, z), out = Math.abs(w.w < w.h ? x : z) / far;
        sky += Math.max(0, (x * n.getX(v) + y * n.getY(v) + z * n.getZ(v)) / far) * out * Math.max(w.w, w.h) * (HEAD - SILL) / Math.max(far * far, 900);
      }
      shape[v] = (open[k]![v]! ** 1.3) * (.8 + .25 * n.getY(v) + 1.2 * sky) + .06;
    }
    const all = mean(shape), out = new Float32Array(at.count * 3);
    for (let i = 0; i < out.length; i++) out[i] = usual[i % 3]! * shape[Math.floor(i / 3)]! / all;
    return out;
  });
}
const mean = (all: ArrayLike<number>) => { let sum = 0; for (let i = 0; i < all.length; i++) sum += all[i]!; return sum / Math.max(1, all.length); };

const REACH = 26, LOW = 60; // how far and how high a piece's shadow goes on the floor and the walls, in inches, by eye
const SLIM: PieceKind[] = ['lamp', 'plant', 'coffee', 'table', 'desk', 'armchair'];
/** Takes the shadow away where a piece was, and puts one where it is now. */
function moveShadow(parts: Part[], light: Light, gone: Placed[], come: Placed[], rug: (piece: number) => boolean) {
  const shapes = gone.flatMap(footprints), far = (x: number, y: number, all: Polygon[]) => Math.min(Infinity, ...all.map(s => away(x, y, s)));
  for (const p of parts) if (p.piece === null ? ['floor', 'wall', 'trim'].includes(p.material) : rug(p.piece)) {
    const k = key(p.piece, p.material), out = light.get(k)!.slice(), at = p.geometry.getAttribute('position'), n = p.geometry.getAttribute('normal'), round = new Map<string, number[]>();
    const side = (v: number) => `${Math.round(n.getX(v))},${Math.round(n.getY(v))},${Math.round(n.getZ(v))}`, d = Float32Array.from({ length: at.count }, (_, v) => at.getY(v) < LOW ? far(at.getX(v), at.getZ(v), shapes) : Infinity);
    for (let v = 0; v < at.count; v++) if (d[v]! > REACH && d[v]! < REACH * 2) { const l = round.get(side(v)) ?? []; l.push(v); round.set(side(v), l); }
    const usual = new Map<string, Float32Array>(); // just outside the shadow, a little under the middle one
    for (const [s, l] of round) { const v = l.sort((v, w) => out[v * 3 + 1]! - out[w * 3 + 1]!)[Math.floor(l.length * .4)]!; usual.set(s, out.slice(v * 3, v * 3 + 3)); }
    for (let v = 0; v < at.count; v++) {
      const to = usual.get(side(v)), up = at.getY(v), lift = smooth(1 - d[v]! / 30) * smooth((LOW - up) / 24);
      let near = 0, dark = 1;
      for (const q of come) { const c = smooth(1 - far(at.getX(v), at.getZ(v), footprints(q)) / 14) * smooth((q.piece.h + 6 - up) / 12); near = Math.max(near, c); dark = Math.min(dark, 1 - (SLIM.includes(q.piece.kind) ? .25 : .7) * c); }
      for (let c = 0; c < 3; c++) { const old = out[v * 3 + c]!, bare = Math.max(old, old + ((to?.[c] ?? old) - old) * lift); out[v * 3 + c] = bare + (Math.min(old, bare * dark) - bare) * near; } // a piece that's still there keeps its own shadow
    }
    light.set(k, out);
  }
}
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

/** Light for the whole room right after a change, from `base`, which is light for the room with `was` in it. `has` is the light a piece already has at this size and in this spot, or nothing when that's new. */
export function firstLight(home: { apartment: Apartment; layout: (Placed | null)[] }, parts: Part[], base: Light, was: (Placed | null)[], has: (piece: number) => Light | null): Light {
  const light: Light = new Map(), anew = new Map<number, Part[]>();
  for (const p of parts) {
    const k = key(p.piece, p.material), old = (p.piece === null ? base : has(p.piece))?.get(k);
    if (old?.length === p.geometry.getAttribute('position').count * 3) light.set(k, old); else anew.set(p.piece!, [...anew.get(p.piece!) ?? [], p]);
  }
  const like = (p: Part) => base.get(key(p.piece, p.material)) ?? [...base].find(([k]) => k.endsWith(` ${p.material}`))?.[1] ?? [.2, .2, .2];
  for (const i of anew.keys()) { const mine = parts.filter(p => p.piece === i); shaped(home.apartment, home.layout[i]!, mine, like).forEach((l, n) => light.set(key(i, mine[n]!.material), l)); }
  const there = home.layout, same = (a?: Placed | null, b?: Placed | null) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), flat = (p?: Placed | null) => p?.piece.kind === 'rug';
  const gone = was.filter((p, i): p is Placed => p !== null && !flat(p) && !same(p, there[i])), come = there.filter((p, i): p is Placed => p !== null && !flat(p) && !same(p, was[i]));
  if (gone.length || come.length) moveShadow(parts, light, gone, come, i => flat(there[i]));
  return light;
}

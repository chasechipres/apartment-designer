// The solids furniture is made of. Inches, y up. Every one gives its material a name, and the texture repeats at a real size.
import * as THREE from 'three';
import { fbm } from './noise.ts';
import type { MaterialName } from './styles.ts';

const materials = new Map<string, THREE.Material>();
/** A stand-in that only carries the name. The app swaps in the real material. */
export function named(name: MaterialName): THREE.Material {
  let m = materials.get(name);
  if (!m) { m = new THREE.MeshBasicMaterial(); m.name = name; materials.set(name, m); }
  return m;
}
export const solid = (g: THREE.BufferGeometry, m: MaterialName, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, named(m));
  o.position.set(x, y, z);
  return o;
};
export function geometry(position: number[], uv: number[], index: number[], normal?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); else g.computeVertexNormals();
  return g;
}

export interface BoxLook { r?: number; size?: number; turn?: boolean; step?: number }
/**
 * A box standing on y, with softened edges. The edges share the faces' normals, so 44 triangles look rounded.
 * `size` is how many inches one repeat of the texture covers, `turn` runs the grain the other way, and `step` is the distance between corners on
 * big faces, which is where light is stored.
 */
export function box(w: number, h: number, d: number, m: MaterialName, x: number, y: number, z: number, look: BoxLook = {}): THREE.Mesh {
  const { size = 24, turn = false, step = 10 } = look, dims = [w, h, d] as const, r = Math.min(look.r ?? .25, w / 2.01, h / 2.01, d / 2.01);
  const half = dims.map(v => v / 2) as [number, number, number], count = dims.map(v => Math.max(1, Math.ceil(v / step))) as [number, number, number];
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const start = new Map<string, number>(), at = (axis: number, side: number, i: number, j: number) => start.get(`${axis}${side}`)! + j * (count[(axis + 1) % 3]! + 1) + i;
  const triangle = (a: number, b: number, c: number) => { // wound to face the way its corners' normals do
    const p = (i: number) => new THREE.Vector3().fromArray(position, i * 3), n = (i: number) => new THREE.Vector3().fromArray(normal, i * 3), A = p(a);
    const face = p(b).sub(A).cross(p(c).sub(A));
    if (face.dot(n(a).add(n(b)).add(n(c))) >= 0) index.push(a, b, c); else index.push(a, c, b);
  };
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, nu = count[u]!, nv = count[v]!;
    start.set(`${axis}${side}`, position.length / 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = [0, 0, 0], n = [0, 0, 0];
      p[axis] = side * half[axis]!; n[axis] = side;
      p[u] = (i / nu * 2 - 1) * (half[u]! - r); p[v] = (j / nv * 2 - 1) * (half[v]! - r);
      position.push(...p); normal.push(...n);
      const [a, b] = axis === 1 ? [p[0]!, p[2]!] : axis === 2 ? [p[0]!, p[1]!] : [p[2]!, p[1]!];
      uv.push((turn ? b : a) / size, (turn ? a : b) / size);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = at(axis, side, i, j), b = at(axis, side, i + 1, j), c = at(axis, side, i, j + 1), e = at(axis, side, i + 1, j + 1);
      triangle(a, b, c); triangle(b, e, c);
    }
  }
  // the vertex of face (axis, side) that sits at ends (or steps) along the other two axes
  const corner = (axis: number, side: number, place: [number, number, number]) => at(axis, side, place[(axis + 1) % 3]!, place[(axis + 2) % 3]!);
  const end = (axis: number, side: number) => side < 0 ? 0 : count[axis]!;
  for (let c = 0; c < 3; c++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const a = (c + 1) % 3, b = (c + 2) % 3;
    for (let k = 0; k < count[c]!; k++) {
      const spot = (step: number): [number, number, number] => { const s: [number, number, number] = [0, 0, 0]; s[c] = k + step; s[a] = end(a, sa); s[b] = end(b, sb); return s; };
      const p = corner(a, sa, spot(0)), q = corner(a, sa, spot(1)), s = corner(b, sb, spot(0)), t = corner(b, sb, spot(1));
      triangle(p, q, s); triangle(q, t, s);
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const s: [number, number, number] = [end(0, sx), end(1, sy), end(2, sz)];
    triangle(corner(0, sx, s), corner(1, sy, s), corner(2, sz, s));
  }
  return solid(geometry(position, uv, index, normal), m, x, y + h / 2, z);
}

export interface Soft { r?: number; puff?: number; wob?: number; seed?: number; size?: number; n?: number }
/** An upholstered block: rounded, filled and slightly uneven. */
export function cushion(w: number, h: number, d: number, m: MaterialName, x: number, y: number, z: number, look: Soft = {}): THREE.Mesh {
  const { r = Math.min(h, d, w) * .32, puff = .1, wob = .35, seed = x * 3 + z * 7 + w, size = 14, n: steps = 15 } = look;
  const g = new THREE.BoxGeometry(2, 2, 2, steps, steps, steps), p = g.getAttribute('position'), uv = g.getAttribute('uv'), n = g.getAttribute('normal');
  const hx = w / 2, hy = h / 2, hz = d / 2, clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v)), spread = (t: number) => Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.6);
  for (let i = 0; i < p.count; i++) {
    const X = spread(p.getX(i)), Y = spread(p.getY(i)), Z = spread(p.getZ(i)), across = Math.abs(n.getX(i)) > .5, up = Math.abs(n.getY(i)) > .5;
    const ix = clamp(X * hx, hx - r), iy = clamp(Y * hy, hy - r), iz = clamp(Z * hz, hz - r);
    let dx = X * hx - ix, dy = Y * hy - iy, dz = Z * hz - iz;
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let px = ix + dx * r, py = iy + dy * r, pz = iz + dz * r;
    const b = puff * Math.min(w, h, d), fx = 1 - X * X, fy = 1 - Y * Y, fz = 1 - Z * Z;
    px += X * b * fy * fz * .6; py += Y * b * fx * fz * 1.5; pz += Z * b * fx * fy * 1.5;
    const uneven = (fbm((px + seed) * .16 + 50, (pz + py * 1.7 + seed) * .16 + 50, 3) - .5) * wob;
    px += dx * uneven; py += dy * uneven; pz += dz * uneven;
    p.setXYZ(i, px, py, pz);
    if (up) uv.setXY(i, px / size, pz / size); else if (across) uv.setXY(i, pz / size, py / size); else uv.setXY(i, px / size, py / size);
  }
  g.computeVertexNormals();
  smoothSeams(g);
  return solid(g, m, x, y + h / 2, z);
}
/** The box's faces meet in doubled corners. Give each pair one normal, so no seam shows. */
function smoothSeams(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? new THREE.Vector3(); sums.set(k, s.add(new THREE.Vector3().fromBufferAttribute(n, i))); }
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i))!.clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
}

/** A square throw pillow with pinched corners. */
export function pillow(side: number, thick: number, m: MaterialName, seed: number): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 36, 18), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), flat = Math.min(1, Math.hypot(x, y));
    const square = (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -.2 * (1 - .055 * Math.abs(Math.cos(2 * a)) ** 3), R = flat ** .85 * side / 2 * square;
    const X = Math.cos(a) * R, Y = Math.sin(a) * R;
    const Z = Math.sign(p.getZ(i)) * thick / 2 * Math.max(0, 1 - flat * flat) ** .62 * (1 + (fbm(X * .22 + seed + 40, Y * .22 + 40, 3) - .5) * .5);
    p.setXYZ(i, X, Y, Z); uv.setXY(i, X / 14, Y / 14);
  }
  g.computeVertexNormals();
  return solid(g, m);
}
type P3 = [x: number, y: number, z: number];
export const cylinder = (top: number, bottom: number, h: number, m: MaterialName, x: number, y: number, z: number, sides = 24) =>
  solid(new THREE.CylinderGeometry(top, bottom, h, sides), m, x, y + h / 2, z);
/** A round bar from a to b. */
export function rod(a: P3, b: P3, r: number, m: MaterialName, rb = r): THREE.Mesh {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = solid(new THREE.CylinderGeometry(rb, r, A.distanceTo(B), 14, 3), m);
  o.position.copy(A).lerp(B, .5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  return o;
}
/** Something turned on a wheel, like a bowl, from its outline. */
export const turned = (outline: [number, number][], m: MaterialName, x = 0, y = 0, z = 0) =>
  solid(new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(q => new THREE.Vector2(...q))).getPoints(28), 36), m, x, y, z);
/** A flat top with round corners. */
export function slab(w: number, d: number, h: number, r: number, m: MaterialName, y: number, size = 30): THREE.Mesh {
  const ring: [number, number][] = [], a = w / 2, b = d / 2;
  for (const [cx, cy, from] of [[a - r, -b + r, -90], [a - r, b - r, 0], [-a + r, b - r, 90], [-a + r, -b + r, 180]] as const)
    for (let i = 0; i <= 14; i++) { const t = (from + i / 14 * 90) * Math.PI / 180; ring.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], n = ring.length;
  const put = (x: number, yy: number, z: number, nx: number, ny: number, nz: number) => { position.push(x, yy, z); normal.push(nx, ny, nz); uv.push(x / size, (z + yy) / size); };
  for (const [side, level] of [[1, h], [-1, 0]] as const) { // rings toward the middle, so light has corners to be stored at
    const base = position.length / 3, steps = 5;
    for (let s = 0; s < steps; s++) for (const [x, z] of ring) { const k = s === 0 ? 1 - .15 / a : 1 - s / steps; put(x * k, level, z * k, 0, side, 0); }
    put(0, level, 0, 0, side, 0);
    const wind = (p: number, q: number, t: number) => side > 0 ? index.push(p, t, q) : index.push(p, q, t);
    for (let s = 0; s < steps - 1; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = base + s * n, q = p + n; wind(p + i, p + j, q + i); wind(p + j, q + j, q + i); }
    const last = base + (steps - 1) * n; for (let i = 0; i < n; i++) wind(last + i, last + (i + 1) % n, base + steps * n);
  }
  const wall = position.length / 3;
  for (const level of [h - .15, .15]) for (let i = 0; i < n; i++) { const [x, z] = ring[i]!, q = Math.floor(i / 15), t = ([-90, 0, 90, 180][q]! + (i % 15) / 14 * 90) * Math.PI / 180; put(x, level, z, Math.cos(t), 0, Math.sin(t)); }
  const quad = (p: number, q: number, s: number, t: number) => index.push(p, q, s, q, t, s);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(wall + i, wall + j, wall + n + i, wall + n + j); quad(i, j, wall + i, wall + j); const under = 5 * n + 1; quad(wall + n + i, wall + n + j, under + i, under + j); }
  return solid(geometry(position, uv, index, normal), m, 0, y, 0);
}

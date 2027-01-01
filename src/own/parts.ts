// A piece of furniture from a list of simple parts, the way Claude writes it down. `ownOf` checks every value, and
// `build` makes the piece at exactly the size someone typed.
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Own, OwnPart, Piece, PieceKind } from '../plan/types.ts';
import { grain, type Paints } from '../scene/colors.ts';
import { box, cushion, cylinder, rod, solid, turned } from '../scene/shapes.ts';
import type { MaterialName } from '../scene/styles.ts';

/** The kinds a piece of one's own can stand in for, when the room works out where it goes. An L-shape counts as its whole rectangle here. */
export const LIKE: PieceKind[] = ['sofa', 'armchair', 'coffee', 'tv', 'rug', 'lamp', 'table', 'desk', 'bed', 'nightstand', 'dresser', 'bookcase', 'sideboard', 'plant'];
const SLOTS: Record<string, MaterialName[]> = { fabric: ['fabric', 'fabric2', 'accent', 'throw', 'duvet', 'sheet'], leather: ['ceramic', 'dark', 'white'], wood: ['wood', 'floor'], paint: ['white', 'trim', 'counter', 'dark', 'ceramic', 'paper'], metal: ['metal', 'steel', 'dark'], glow: ['lantern'], screen: ['screen'] };
const THEME: Record<string, MaterialName> = { wood: 'wood', fabric: 'fabric2', metal: 'metal' }; // what follows the style, when a color says "theme"
const MOST = 60, COLORS = 6, FAR = 150; // parts, colors, and inches from the middle: nothing is further out (estimates, from the 15 pieces this was tried on)
const SOFT = 12, STEP = 10; // with more cushions than this each gets fewer corners, for phones (estimate). Light is stored every 10 inches, as in `box`
const rad = Math.PI / 180, near = (n: number) => Math.round(n * 100) / 100;

// ---- checking ----
const num = (v: unknown, low = -FAR, high = FAR): v is number => typeof v === 'number' && v >= low && v <= high; // false for NaN too
const nums = (v: unknown, n: number, low = -FAR): number[] | null => Array.isArray(v) && v.length === n && v.every(x => num(x, low)) ? (v as number[]).map(near) : null;
const spots = (v: unknown, n: number, least: number): number[][] | null => { const all = Array.isArray(v) && v.length >= least && v.length <= 40 ? v.map(q => nums(q, n)) : [null]; return all.every(q => q !== null) ? all : null; };
/** The part with only what belongs in it, or null when something's wrong with it. */
const part = (p: unknown[]) => fields(p) as OwnPart | null;
function fields([shape, color, a, b, c, d, e, f, g]: unknown[]): unknown[] | null {
  if (typeof color !== 'string') return null;
  switch (shape) {
    case 'box': case 'soft': { const at = nums(a, 3), size = nums(b, 3, .05), turn = nums(c, 3, -360); return at && size && [shape, color, at, size, ...(turn ? [turn] : [])]; }
    case 'round': { const at = nums(a, 3), size = nums(b, 3, .05); return at && size && [shape, color, at, size, ...(num(c, 0, 5) ? [near(c)] : [])]; }
    case 'pad': case 'ball': { const at = nums(a, 3), size = nums(b, 3, .05); return at && size && [shape, color, at, size]; }
    case 'bar': { const from = nums(a, 3), to = nums(b, 3); return from && to && num(c, .1, 20) && Math.hypot(...from.map((v, i) => v - to[i]!)) > .1 ? [shape, color, from, to, near(c), ...(num(d, .1, 20) ? [near(d)] : [])] : null; }
    case 'tube': { const way = spots(a, 3, 2); return way && num(b, .1, 20) && way.every((p, i) => !i || Math.hypot(...p.map((v, k) => v - way[i - 1]![k]!)) > .1) ? [shape, color, way, near(b)] : null; }
    case 'outline': { const way = spots(b, 2, 3); return (a === 'side' || a === 'front' || a === 'top') && way && Math.abs(way.reduce((n, [x, y], i) => n + x! * way.at(i - 1)![1]! - y! * way.at(i - 1)![0]!, 0)) > .1 && num(c) && num(d, c + .05) ? [shape, color, a, way, near(c), near(d)] : null; }
    case 'arc': { const at = nums(a, 2); return at && num(b, 1) && num(c, .1, b) && num(d, -360, 360) && num(e, d + 1, d + 360) && num(f) && num(g, f + .1) ? [shape, color, at, ...[b, c, d, e, f, g].map(near)] : null; }
    default: return null;
  }
}
/** Takes a piece out of anything, like Claude's answer or a code, and leaves out the parts that aren't right. Null when there's no piece in it. */
export function ownOf(v: unknown): Own | null {
  const { name, like, colors, parts } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, kind = LIKE.find(k => k === like), said = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} '’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim() : '';
  if (!kind || !Array.isArray(parts) || !colors || typeof colors !== 'object') return null;
  const own: Own = { name: said || 'Your piece', like: kind, colors: {}, parts: [] };
  for (const [id, c] of Object.entries(colors).slice(0, COLORS)) { const [finish, hex] = Array.isArray(c) ? c as unknown[] : []; if (/^[a-z]$/.test(id) && typeof finish === 'string' && Object.hasOwn(SLOTS, finish) && (hex === 'theme' ? Object.hasOwn(THEME, finish) : typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex))) own.colors[id] = [finish, hex === 'theme' ? hex : (hex as string).toUpperCase()]; }
  for (const p of (parts as unknown[]).slice(0, MOST)) { const good = Array.isArray(p) && Object.hasOwn(own.colors, String(p[1])) ? part(p) : null; if (good) own.parts.push(good); }
  // flat on every side can't be stretched to a size
  return own.parts.length && size(draw(own)).every(n => n > .01) ? own : null;
}

// ---- building ----
/** Which of the room's materials each color uses, and its paint. */
function materials(own: Own): { of: Map<string, MaterialName>; paints: Paints } {
  const of = new Map<string, MaterialName>(), paints: Paints = {}, all = Object.entries(own.colors), theme = all.flatMap(([, [finish, hex]]) => hex === 'theme' ? [THEME[finish]!] : []); // those keep the style's paint, so no other color may use them
  for (const [id, [finish, hex]] of all) { if (hex === 'theme') { of.set(id, THEME[finish]!); continue; } const slots = SLOTS[finish]!, m = slots.find(n => !(n in paints) && !theme.includes(n)) ?? slots.at(-1)!; of.set(id, m); paints[m] ??= finish === 'wood' ? grain(hex) : hex; }
  return { of, paints };
}
export const ownPaints = (own: Own): Paints => materials(own).paints;
function extrude(s: THREE.Shape, deep: number, m: MaterialName): THREE.Mesh {
  const cut = new TessellateModifier(STEP, 5).modify(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 24 })), g = toCreasedNormals(cut, 40 * rad), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 24, uv.getY(i) / 24);
  return solid(mergeVertices(g), m);
}
function make(p: OwnPart, m: MaterialName, corners: number): THREE.Object3D {
  if (p[0] === 'bar') { const [, , from, to, thick, end = thick] = p; return rod(from, to, thick / 2, m, end / 2); }
  if (p[0] === 'tube') { const [, , way, thick] = p; return solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way.map(q => new THREE.Vector3(...q))), Math.min(60, way.length * 6), thick / 2, 10), m); }
  if (p[0] === 'arc') {
    const [, , [x, z], radius, thick, from, to, bottom, top] = p, s = new THREE.Shape(), at = (deg: number) => (deg - 90) * rad; // seen from above, x right and y as z
    s.absarc(0, 0, radius, at(from), at(to), false); s.absarc(0, 0, radius - thick, at(to), at(from), true);
    const o = extrude(s, top - bottom, m); o.rotation.x = Math.PI / 2; o.position.set(x, top, z); return o;
  }
  if (p[0] === 'outline') {
    const [, , seen, points, from, to] = p, o = extrude(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(seen === 'side' ? -x : x, y))), to - from, m);
    if (seen === 'side') { o.rotation.y = Math.PI / 2; o.position.x = from; } else if (seen === 'front') o.position.z = from; else { o.rotation.x = Math.PI / 2; o.position.y = to; }
    return o;
  }
  const [x, y, z] = p[2], [w, h, d] = p[3], low = y - h / 2;
  if (p[0] === 'box' || p[0] === 'soft') {
    const o = p[0] === 'box' ? box(w, h, d, m, x, low, z) : cushion(w, h, d, m, x, low, z, { wob: .2, n: corners });
    if (p[4]) { const [i, j, k] = p[4]; o.rotation.set(i * rad, j * rad, k * rad); }
    return o;
  }
  if (p[0] === 'ball') { const o = solid(new THREE.SphereGeometry(.5, 24, 16), m, x, y, z); o.scale.set(w, h, d); return o; }
  const r = w / 2, e = Math.min(r, h / 2), top = p[0] === 'round' ? p[4] ?? 1 : 1, wide = Math.max(1, top);
  const o = p[0] === 'pad' ? turned([[0, 0], [r - e, 0], [r - e * .3, e * .3], [r, h / 2], [r - e * .3, h - e * .3], [r - e, h], [0, h]], m, x, low, z) : cylinder(r * top / wide, r / wide, h, m, x, low, z, 28);
  o.scale.z = d / w; return o;
}
function draw(own: Own): THREE.Group {
  const g = new THREE.Group(), { of } = materials(own), corners = own.parts.filter(p => p[0] === 'soft').length > SOFT ? 8 : 15;
  for (const p of own.parts) g.add(make(p, of.get(p[1])!, corners));
  return g;
}
const around = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true), size = (o: THREE.Object3D) => around(o).getSize(new THREE.Vector3()).toArray();
/** The piece standing on the floor, stretched so that it takes up exactly its size. */
export function build(own: Own, { w, d, h }: Pick<Piece, 'w' | 'd' | 'h'>): THREE.Group {
  const o = draw(own), b = around(o), mid = b.getCenter(new THREE.Vector3()), [x, y, z] = size(o), g = new THREE.Group();
  o.position.set(-mid.x, -b.min.y, -mid.z); g.add(o); g.scale.set(w / x!, h / y!, d / z!);
  return new THREE.Group().add(g);
}

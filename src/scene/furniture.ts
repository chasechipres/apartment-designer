// Furniture from its real width, depth and height, in inches. Back is -z, floor is y = 0. Shapes are ours, not any product's.
import * as THREE from 'three';
import { long } from '../plan/checks.ts';
import { ell } from '../plan/geometry.ts';
import { build } from '../own/parts.ts';
import type { Piece, PieceKind } from '../plan/types.ts';
import { fbm, noise, random } from './noise.ts';
import { box, cushion, cylinder, geometry, pillow, rod, slab, solid, turned } from './shapes.ts';
import type { MaterialName } from './styles.ts';

type Size = Pick<Piece, 'w' | 'd' | 'h' | 'shape' | 'side'>;
const SIDES = [-1, 1] as const;
const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); for (const p of parts) g.add(p); return g; };
const fourLegs = (w: number, d: number, make: (x: number, z: number) => THREE.Object3D) => SIDES.flatMap(a => SIDES.map(b => make(a * w, b * d)));
const BOWL: [number, number][] = [[0, .2], [2, .2], [3.6, 1], [4.9, 2.9], [5, 3.1], [4.7, 3], [3.4, 1.3], [0, .6]];
const VASE: [number, number][] = [[0, .1], [2.2, .1], [3.4, 3], [2.6, 6.4], [1.1, 8.4], [1.3, 9.4], [1, 9.4], [.9, 8], [0, 7]];

/** A blanket folded over the left arm of a sofa. */
function blanket(arm: number, w: number): THREE.Object3D {
  const ax = -w / 2 + arm / 2, out = arm / 2, wide = 15, long = 44, across = 30;
  const path = new THREE.CatmullRomCurve3([[ax + out + .7, 19], [ax + out + .8, 22.5], [ax + 2.4, 24.8], [ax - 2.4, 24.9], [ax - out - .7, 22.4], [ax - out - .9, 16], [ax - out - .8, 10.5]]
    .map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= long; i++) {
    const p = path.getPointAt(i / long), t = path.getTangentAt(i / long), hem = (fbm(i * .1 + 9, 4, 2) - .5) * 1.4;
    for (let j = 0; j <= across; j++) {
      const v = j / across, lift = Math.abs(fbm(i * .12 + 3, v * 5 + 3, 3) - .5) * .9 + Math.abs(Math.sin(v * 17)) * .12;
      position.push(p.x - t.y * lift * -1 * Math.sign(ax - p.x || 1) * -1, p.y + Math.abs(t.x) * lift, 5 + (v - .5) * wide + hem);
      uv.push(i / long * 1.8, v * 1.1);
    }
  }
  for (let i = 0; i < long; i++) for (let j = 0; j < across; j++) { const k = i * (across + 1) + j, n = k + across + 1; index.push(k, n, k + 1, k + 1, n, n + 1); }
  return solid(geometry(position, uv, index), 'throw');
}

function sofa({ w, d, h }: Size) {
  const arm = 7, seat = (w - 2 * arm) / 2;
  const g = group(
    box(w - 3, 2.2, d - 4, 'wood', 0, 4.6, 0, { r: .4, size: 30 }), ...fourLegs(w / 2 - 9, d / 2 - 6, (x, z) => cylinder(1.1, .8, 4.8, 'wood', x, 0, z, 16)),
    cushion(w, 5.5, d, 'fabric', 0, 6.4, 0, { r: 1.6, puff: .02, wob: .15 }), cushion(w - 2, h - 10, 7.5, 'fabric', 0, 9, -d / 2 + 3.9, { r: 2.4, puff: .03, wob: .25 }), blanket(arm, w));
  for (const s of SIDES) {
    g.add(cushion(arm, 15.5, d - 1, 'fabric', s * (w / 2 - arm / 2), 8.5, .2, { r: 2.6, puff: .05, wob: .25 }));
    g.add(cushion(seat - .4, 6.6, d - 9, 'fabric', s * seat / 2, 11.2, 3.6, { r: 2.2, puff: .13, wob: .5, n: 18 }));
    const back = cushion(seat - .8, 16.5, 8, 'fabric', s * seat / 2, 16.4, -d / 2 + 10.4, { r: 3, puff: .17, wob: .8, n: 18 });
    back.rotation.x = -.17;
    g.add(back);
  }
  const one = pillow(19, 7, 'accent', 3), two = pillow(17, 6.5, 'fabric2', 9);
  one.position.set(w / 2 - 16.5, 25.6, .8); one.rotation.set(-.32, -.28, .1);
  two.position.set(w / 2 - 26, 24.6, 3.4); two.rotation.set(-.36, .1, -.12);
  return g.add(one, two);
}

/** The same sofa with one long end to put your feet up. */
function sectional(size: Size) {
  const { w, d, h } = size, { seat, end, side } = ell(size), arm = 7, back = -d / 2, run = back + seat / 2, foot = side * (w - end) / 2, wide = end - arm, rest = w - 2 * arm - wide, n = Math.max(1, Math.round(rest / 31));
  const leg = (x: number, z: number) => cylinder(1.1, .8, 4.8, 'wood', x, 0, z, 16), throwOver = blanket(arm, w);
  throwOver.position.z = run;
  const g = group(
    box(w - 3, 2.2, seat - 4, 'wood', 0, 4.6, run, { r: .4, size: 30 }), box(end - 3, 2.2, d - seat, 'wood', foot, 4.6, seat / 2 - 2, { r: .4, size: 30 }),
    ...SIDES.flatMap(s => [leg(s * (w / 2 - 9), back + 6), leg(foot + s * (end / 2 - 5), d / 2 - 6)]), leg(-side * (w / 2 - 9), back + seat - 6),
    cushion(w, 5.5, seat, 'fabric', 0, 6.4, run, { r: 1.6, puff: .02, wob: .15 }), cushion(end, 5.5, d, 'fabric', foot, 6.4, 0, { r: 1.6, puff: .02, wob: .15 }),
    cushion(w - 2, h - 10, 7.5, 'fabric', 0, 9, back + 3.9, { r: 2.4, puff: .03, wob: .25 }), throwOver);
  for (const s of SIDES) g.add(cushion(arm, 15.5, seat - 1, 'fabric', s * (w / 2 - arm / 2), 8.5, run + .2, { r: 2.6, puff: .05, wob: .25 }));
  const place = (x: number, across: number, deep: number) => {
    g.add(cushion(across - .4, 6.6, deep - 9, 'fabric', x, 11.2, back + 8 + (deep - 9) / 2, { r: 2.2, puff: .13, wob: .5, n: 18 }));
    const b = cushion(across - .8, 16.5, 8, 'fabric', x, 16.4, back + 10.4, { r: 3, puff: .17, wob: .8, n: 18 });
    b.rotation.x = -.17; g.add(b);
  };
  place(side * (w / 2 - arm - wide / 2), wide, d);
  for (let i = 0; i < n; i++) place(-side * (w / 2 - arm - (i + .5) * rest / n), rest / n, seat);
  const one = pillow(19, 7, 'accent', 3), two = pillow(17, 6.5, 'fabric2', 9);
  one.position.set(w / 2 - 16.5, 25.6, run + .8); one.rotation.set(-.32, -.28, .1);
  two.position.set(w / 2 - 26, 24.6, run + 3.4); two.rotation.set(-.36, .1, -.12);
  return g.add(one, two);
}

function armchair({ w, d }: Size) {
  const a = w / 2 - 1, g = group();
  for (const s of SIDES) g.add(
    rod([s * a, 0, d / 2 - 3], [s * a, 21.5, d / 2 - 4.5], .75, 'wood', .85), rod([s * a, 0, -d / 2 + 2], [s * a, 21.5, -d / 2 + 6], .75, 'wood', .85),
    box(2.6, 1.1, d - 5, 'wood', s * a, 21, .4, { r: .5, turn: true }), rod([s * a, 11, d / 2 - 3.8], [s * a, 9.6, -d / 2 + 4], .6, 'wood'));
  g.add(rod([-a, 11, d / 2 - 3.8], [a, 11, d / 2 - 3.8], .6, 'wood'), rod([-a, 9.6, -d / 2 + 4], [a, 9.6, -d / 2 + 4], .6, 'wood'), rod([-a, 21.4, -d / 2 + 5.6], [a, 21.4, -d / 2 + 5.6], .6, 'wood'));
  const seat = cushion(w - 5, 5.2, d - 7, 'fabric2', 0, 10.6, 2.2, { r: 2, puff: .12, wob: .4 }), back = cushion(w - 5.5, 20, 5.4, 'fabric2', 0, 13.4, -d / 2 + 7, { r: 2.2, puff: .16, wob: .5, n: 18 });
  seat.rotation.x = .05; back.rotation.x = -.26;
  return g.add(seat, back);
}

/** How round the corners of a top are, for its shape. */
const corner = (w: number, d: number, shape: Piece['shape'], less = 0) => shape === 'rectangular' ? 1 : Math.min(w, d) / 2 - .5 - less;
function coffee({ w, d, h, shape }: Size) {
  const s = Math.min(1, d / 24, w / 34), at = w * .16, book = box(10.2 * s, .9, 7.8 * s, 'accent', -at + .4, h + 1.1, .2, { r: .1 }), legs = shape === 'rectangular' ? [w / 2 - 3, d / 2 - 3] as const : shape === 'round' ? [w * .3, d * .3] as const : [w / 2 - d * .4, d / 2 - 5] as const;
  book.rotation.y = .16;
  return group(slab(w, d, 1.5, corner(w, d, shape), 'wood', h - 1.5), slab(legs[0] * 2 + 1, legs[1] * 2 + 1, .8, corner(legs[0] * 2 + 1, legs[1] * 2 + 1, shape, 1), 'wood', h * .31),
    ...fourLegs(legs[0], legs[1], (x, z) => rod([x * 1.03, 0, z * 1.06], [x, h - 1.4, z], .7, 'wood', 1)),
    box(11 * s, 1.1, 8.4 * s, 'paper', -at, h, .5, { r: .1 }), book, turned(BOWL.map(([x, y]) => [x * s, y * s]), 'ceramic', w * .18, h, -1),
    turned([[0, .1], [1.2, .1], [1.35, 1.4], [1.35, 3], [1.2, 3], [1.15, .5], [0, .4]], 'dark', w * .18 + 4, h, Math.min(d / 2 - 4, 5)));
}

function lamp({ h }: Size) {
  const y = h - 10, g = group(rod([0, y - 7, 0], [0, y, 0], .3, 'metal'));
  for (let i = 0; i < 3; i++) { const t = i * 2.094 + .5; g.add(rod([Math.cos(t) * 8, 0, Math.sin(t) * 8], [Math.cos(t) * .6, y - 6, Math.sin(t) * .6], .35, 'metal')); }
  const shade = new THREE.SphereGeometry(8.4, 40, 72), p = shade.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const k = 1 + .014 * Math.cos(p.getY(i) / 8.4 * 58) + (noise(p.getX(i) * .8 + 20, p.getZ(i) * .8 + p.getY(i) + 20) - .5) * .012;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * .92, p.getZ(i) * k);
  }
  shade.computeVertexNormals();
  return g.add(solid(shade, 'lantern', 0, y, 0));
}

function tv({ w, d, h }: Size) {
  const g = group(box(w, 1, d, 'wood', 0, h - 1, 0, { size: 30 }), box(w, 1, d, 'wood', 0, 6, 0, { size: 30 }), box(1, h - 6, d, 'wood', -w / 2 + .5, 6, 0), box(1, h - 6, d, 'wood', w / 2 - .5, 6, 0),
    box(w - 1, h - 7, .5, 'wood', 0, 6.5, -d / 2 + .5), ...fourLegs(w / 2 - 5, d / 2 - 2.5, (x, z) => cylinder(.8, .6, 6, 'wood', x, 0, z, 14)),
    box(48.4, 27.6, 1.2, 'screen', 0, h + 5, -d / 2 + 1.6, { r: .3 }), turned(VASE, 'ceramic', w / 2 - 6, h, 1.5));
  for (let i = 0; i < Math.floor((w - 3.5) / 1.45); i++) g.add(box(.72, h - 8.2, .8, 'wood', -w / 2 + 2 + i * 1.45, 7.1, d / 2 - .9, { r: .12, turn: true }));
  return g;
}

const BOOKS: MaterialName[] = ['book0', 'book1', 'book2', 'book3', 'paper'];
function bookcase({ w, d, h }: Size) {
  const g = group(), next = random(41), shelves = 5, rise = (h - 4) / shelves;
  for (const s of SIDES) g.add(box(1, h, d, 'wood', s * (w / 2 - .5), 0, 0, { r: .15, turn: true }));
  for (let i = 0; i <= shelves; i++) g.add(box(w - 2, 1, d - .3, 'wood', 0, 3 + i * rise, 0, { r: .12 }));
  [12, 15, 9, 11, 9].map(n => Math.floor(n * (w - 3) / 29)).forEach((books, i) => {
    let x = -w / 2 + 1.6;
    const y = 4 + i * rise;
    for (let b = 0; b < books; b++) {
      const bw = .8 + next() * 1.1, bh = 7.6 + next() * 3, bd = 5.8 + next() * 2;
      g.add(box(bw, bh, bd, BOOKS[Math.floor(next() * BOOKS.length)]!, x + bw / 2, y, d / 2 - 1.6 - bd / 2, { r: .08 }));
      x += bw + .04;
    }
  });
  const y = (i: number) => 4 + i * rise;
  return g.add(turned([[0, .1], [2.4, .1], [3.3, 2.6], [2.6, 5.4], [1.6, 6.2], [1.5, 6], [0, 5]], 'ceramic', w * .3, y(2), .5), box(8.5, 7.5, Math.min(9, d - 2), 'accent', w * .325, y(0), 0, { r: .8 }),
    turned([[0, .1], [1.8, .1], [2.4, 4], [1.5, 8], [1.7, 8.6], [1.4, 8.4], [0, 7]], 'dark', w * .3, y(4), 0),
    box(7, 1, 5.4, 'book0', w * .34, y(3), .4, { r: .1 }), box(6.4, .9, 5, 'book1', w * .33, y(3) + 1, .3, { r: .1 }), box(6, 1.1, 5, 'book2', w * .345, y(3) + 1.9, .5, { r: .1 }));
}

function plant({ h }: Size) {
  const g = group(turned([[0, .1], [5, .1], [6.4, 2.4], [7.2, 8], [7.4, 12.4], [7, 12.6], [6.7, 12], [0, 11.4]], 'ceramic'), cylinder(6.6, 6.6, .4, 'soil', 0, 11.2, 0));
  const next = random(23), position: number[] = [], uv: number[] = [], index: number[] = [];
  const leaf = (from: THREE.Vector3, to: THREE.Vector3, long: number, wide: number, twist: number) => {
    const d = to.normalize(), side = new THREE.Vector3(0, 1, 0).cross(d).normalize().applyAxisAngle(d, twist), up = d.clone().cross(side), base = position.length / 3, nx = 8, nw = 4;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nw; j++) {
      const t = i / nx, s = j / nw * 2 - 1, w = wide * Math.sin(Math.PI * (t * .97 + .015) ** .72) ** 1.05;
      const q = from.clone().addScaledVector(d, t * long).addScaledVector(side, s * w / 2).addScaledVector(up, Math.abs(s) * w * .12);
      position.push(q.x, q.y - t * t * long * .28, q.z); uv.push(t, s);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nw; j++) { const k = base + i * (nw + 1) + j; index.push(k, k + nw + 1, k + 1, k + 1, k + nw + 1, k + nw + 2); }
  };
  for (let s = 0; s < 9; s++) {
    const a = s * 2.4 + next(), lean = .05 + next() * .17, tall = (h - 13) * (.55 + next() * .5), c = Math.cos(a), z = Math.sin(a);
    const stem = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c * 1.4, 11, z * 1.4), new THREE.Vector3(c * 3, 11 + tall * .5, z * 3), new THREE.Vector3(c * tall * lean * 1.1, 11 + tall, z * tall * lean * 1.1));
    g.add(solid(new THREE.TubeGeometry(stem, 12, .22, 6), 'stem'));
    for (let i = 2; i < 9; i++) { const turn = a + i * 2.1 + next() * .6; leaf(stem.getPoint(i / 8), new THREE.Vector3(Math.cos(turn), .35 + next() * .5, Math.sin(turn)), 5 + next() * 2.4, 2.5 + next() * 1, (next() - .5) * .7); }
  }
  return g.add(solid(geometry(position, uv, index), 'leaf'));
}

function chair() {
  const g = group(cushion(17.5, 1.8, 16.5, 'fabric2', 0, 16.6, .4, { r: .8, puff: .1, wob: .1, n: 10 }), box(17, 1, 16, 'wood', 0, 15.7, .4, { r: .4 }));
  for (const s of SIDES) g.add(rod([s * 8, 0, 7.6], [s * 7.6, 16, 7], .6, 'wood', .75), rod([s * 7.8, 0, -8.4], [s * 7.4, 30, -8.6], .6, 'wood', .75));
  const rail = new THREE.CatmullRomCurve3([[-9.4, 28.5, -4], [-7, 29.4, -8.2], [0, 29.8, -9.8], [7, 29.4, -8.2], [9.4, 28.5, -4]].map(q => new THREE.Vector3(...q)));
  return g.add(solid(new THREE.TubeGeometry(rail, 28, 1, 10), 'wood'));
}
function table({ w, d, h, shape }: Size) {
  const box4 = shape === 'rectangular', g = group(slab(w, d, 1.4, corner(w, d, shape, -.3), 'wood', h - 1.4), turned(BOWL.map(([x, y]) => [x * 1.28, y * 1.15]), 'ceramic', 0, h, 0));
  const six = long({ kind: 'table', name: '', w, d, h, shape });
  for (let i = 0; i < (six ? 6 : 4); i++) { // the last two of six sit next to the ones on the long sides
    const turn = (i < 4 ? i : (i - 4) * 2) * Math.PI / 2, c = chair(), out = (i % 2 && i < 4 ? w : d) / 2 + 6, along = six && Math.abs(Math.sin(turn)) < .5 ? (i < 4 ? -1 : 1) * w / 5 : 0;
    c.position.set(Math.sin(turn) * out + along, 0, Math.cos(turn) * out); c.rotation.y = turn + Math.PI;
    g.add(c);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .785, x = Math.sign(Math.cos(a)) * (w / 2 - 3), z = Math.sign(Math.sin(a)) * (d / 2 - 3);
    g.add(box4 ? rod([x, 0, z], [x, h - 1.4, z], .9, 'wood', 1.2) : rod([Math.cos(a) * w * .36, 0, Math.sin(a) * d * .36], [Math.cos(a) * w * .27, h - 1.4, Math.sin(a) * d * .27], .8, 'wood', 1.2));
  }
  return g;
}
function desk({ w, d, h }: Size) {
  const c = chair();
  c.position.set(0, 0, d / 2 + 9); c.rotation.y = Math.PI;
  return group(box(w, 1.2, d, 'wood', 0, h - 1.2, 0, { r: .3, size: 30 }), ...fourLegs(w / 2 - 3, d / 2 - 3, (x, z) => rod([x * 1.02, 0, z * 1.05], [x, h - 1.2, z], .6, 'wood', .9)),
    box(w - 8, 3, d - 6, 'wood', 0, h - 4.2, -.5, { r: .2 }), box(24, 14, .8, 'screen', 0, h + 5, -d / 2 + 6, { r: .3 }), box(1.4, 5, 1, 'metal', 0, h, -d / 2 + 5.4), box(8, .4, 6, 'metal', 0, h, -d / 2 + 6),
    box(14, .6, 5, 'paper', 0, h, 3, { r: .2 }), c);
}

function bed({ w, d, h }: Size) {
  const g = group(box(w, 4, d, 'wood', 0, 5, 0, { r: .5, size: 34 }), ...SIDES.flatMap(s => [-d / 2 + 5, d / 2 - 9].map(z => box(3, 5, 3, 'wood', s * (w / 2 - 6), 0, z))),
    box(w, h - 9, 1.4, 'wood', 0, 9, -d / 2 + .8, { r: .4, size: 34 }), cushion(w - 3, 10, d - 5, 'sheet', 0, 8.5, 1.2, { r: 2.4, puff: .03, wob: .2 }),
    cushion(w + 2.5, 6.5, d - 28, 'duvet', 0, 14, 13.2, { r: 3, puff: .1, wob: 1, n: 20 }), cushion(w + 5, 7, 12, 'sheet', 0, 15.4, -d / 2 + 31, { r: 2.6, puff: .06, wob: .4 }),
    cushion(w + 5, 6.4, 21, 'throw', 0, 15.6, d / 2 - 17, { r: 2.4, puff: .1, wob: .5 }));
  for (let i = 0; i < Math.floor((w - 2) / 2.6); i++) g.add(box(1.7, h - 12, .7, 'wood', -w / 2 + 2.4 + i * 2.6, 10.5, -d / 2 + 1.7, { r: .2, turn: true }));
  for (const s of SIDES) { const p = cushion(27, 7, 17, 'sheet', s * 14.8, 17, -d / 2 + 12.5, { r: 3.2, puff: .2, wob: 1 }); p.rotation.x = .42; g.add(p); }
  const small = pillow(18, 6, 'accent', 5);
  small.position.set(0, 26, -d / 2 + 21); small.rotation.x = -.5;
  return g.add(small);
}
function nightstand({ w, d, h }: Size) {
  const shade = new THREE.SphereGeometry(4.6, 28, 20);
  shade.scale(1, .85, 1);
  return group(box(w, h - 8, d, 'wood', 0, 8, 0, { r: .4, size: 26 }), box(w - 2, 6.4, .4, 'wood', 0, h - 8.2, d / 2 + .1, { r: .1, size: 26 }),
    ...fourLegs(w / 2 - 2, d / 2 - 2, (x, z) => cylinder(.7, .55, 8, 'wood', x, 0, z, 14)), solid(shade, 'lantern', 0, h + 5, -1), cylinder(2, 2.2, 1.2, 'wood', 0, h, -1));
}
function dresser({ w, d, h }: Size) {
  const g = group(box(w, h - 6, d, 'wood', 0, 6, 0, { r: .4, size: 34 }), ...fourLegs(w / 2 - 3, d / 2 - 3, (x, z) => cylinder(.9, .7, 6, 'wood', x, 0, z, 14)), turned(VASE.map(([x, y]) => [x * 1.17, y * 1.17]), 'ceramic', -w / 2 + 9, h, 0),
    box(13, 1.2, 9, 'paper', w / 2 - 12, h, 0, { r: .1 }));
  for (const x of SIDES) for (let r = 0; r < 3; r++) g.add(box(w / 2 - 1.6, 7.6, .5, 'wood', x * (w / 4 - .1), 7 + r * 8.3, d / 2 + .1, { r: .15, size: 34 }), box(5, .5, .7, 'dark', x * (w / 4), 12.5 + r * 8.3, d / 2 + .5, { r: .15 }));
  return g;
}
function sideboard({ w, d, h }: Size) {
  const g = group(box(w, h - 7, d, 'wood', 0, 7, 0, { r: .4, size: 36 }), ...fourLegs(w / 2 - 4, d / 2 - 3, (x, z) => cylinder(.9, .7, 7, 'wood', x, 0, z, 14)));
  for (let i = 0; i < 4; i++) g.add(box(w / 4 - .8, h - 9, .5, 'wood', (i - 1.5) * w / 4, 8, d / 2 + .1, { r: .15, size: 36 }));
  return g;
}
const rug = ({ w, d, shape }: Size) => group(shape === 'round' ? slab(w, d, .55, corner(w, d, shape, -.4), 'rug', .02, 40) : box(w, .55, d, 'rug', 0, .02, 0, { r: .25, size: 40, step: 3 }));

const MAKE: Record<PieceKind, (size: Size) => THREE.Group> = { sofa, armchair, coffee, tv, rug, lamp, table, desk, bed, nightstand, dresser, bookcase, sideboard, plant, sectional };
export const furniture = (piece: Piece): THREE.Group => piece.own ? build(piece.own, piece) : MAKE[piece.kind](piece);

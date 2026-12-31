// Draws invented floor plans with known sizes, for the upload test. Sizes are random, so whoever reads the pictures can't know them.
// node trial/make.ts <folder for pictures> <folder for answers>
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { homography, warp } from './flat.ts';
import type { Rect } from '../src/plan/types.ts';

const [pics, answers] = process.argv.slice(2) as [string, string];
const R = Math.random, between = (a: number, b: number) => Math.round(a + R() * (b - a)), IN = 5, OUT = 8;
interface Room { name: string; rect: Rect }
interface Gap { type: 'door' | 'opening' | 'window' | 'entry'; rect: Rect }
interface Plan { rooms: Room[]; gaps: Gap[]; width: number; depth: number }

function split(r: Rect, target: number): Rect[] {
  if (r.w * r.h < target * (.7 + R() * .9)) return [r];
  const wide = r.w > r.h, long = wide ? r.w : r.h, at = between(long * .32, long * .62);
  if (Math.min(at, long - at - IN) < 42) return [r];
  const [a, b] = wide ? [{ ...r, w: at }, { ...r, x: r.x + at + IN, w: r.w - at - IN }] : [{ ...r, h: at }, { ...r, y: r.y + at + IN, h: r.h - at - IN }];
  return [...split(a, target), ...split(b, target)];
}
function shared(a: Rect, b: Rect): Rect | null {
  const y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h), x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w);
  for (const [p, q] of [[a, b], [b, a]] as const) {
    if (p.x + p.w + IN === q.x && y1 - y0 > 40) return { x: p.x + p.w, y: y0, w: IN, h: y1 - y0 };
    if (p.y + p.h + IN === q.y && x1 - x0 > 40) return { x: x0, y: p.y + p.h, w: x1 - x0, h: IN };
  }
  return null;
}
const part = (wall: Rect, long: number, at = 4 + R() * ((wall.w > wall.h ? wall.w : wall.h) - long - 8)): Rect =>
  wall.w > wall.h ? { ...wall, x: Math.round(wall.x + at), w: long } : { ...wall, y: Math.round(wall.y + at), h: long };
function plan(count: [number, number], open: boolean): Plan {
  for (;;) {
    const width = between(270, 470), depth = between(270, 440), rects = split({ x: 0, y: 0, w: width, h: depth }, 17000);
    if (rects.length < count[0] || rects.length > count[1]) continue;
    const order = [...rects].sort((a, b) => b.w * b.h - a.w * a.h), names = ['LIVING', 'BEDROOM', 'KITCHEN', 'BATH', 'BEDROOM 2', 'CLOSET', 'STUDY', 'STORAGE'];
    const rooms = order.map((rect, i) => ({ name: names[i]!, rect })), gaps: Gap[] = [], joined = new Set([0]);
    while (joined.size < rooms.length) {
      const next = rooms.flatMap((_, i) => joined.has(i) ? [] : [...joined].flatMap(j => { const w = shared(rooms[i]!.rect, rooms[j]!.rect); return w ? [{ i, j, w }] : []; }))[0];
      if (!next) break;
      const { i, j, w } = next, long = Math.max(w.w, w.h), all = open && rooms[i]!.name === 'KITCHEN' && j === 0;
      gaps.push(all ? { type: 'opening', rect: w } : { type: 'door', rect: part(w, Math.min(between(28, 34), long - 10)) });
      joined.add(i);
    }
    if (joined.size < rooms.length || (open && !gaps.some(g => g.type === 'opening'))) continue;
    let entry = false;
    for (const { name, rect: r } of rooms) {
      const outer = [r.y === 0 && { x: r.x, y: -OUT, w: r.w, h: OUT }, r.x === 0 && { x: -OUT, y: r.y, w: OUT, h: r.h }, r.y + r.h === depth && { x: r.x, y: depth, w: r.w, h: OUT }, r.x + r.w === width && { x: width, y: r.y, w: OUT, h: r.h }].filter(w => w !== false);
      if (name === 'LIVING' && outer[0]) { gaps.push({ type: 'entry', rect: part(outer[0], 36) }); entry = true; outer.shift(); }
      if (!['BATH', 'CLOSET', 'STORAGE'].includes(name) && outer[0]) gaps.push({ type: 'window', rect: part(outer[0], Math.min(between(36, 80), Math.max(outer[0].w, outer[0].h) - 12)) });
    }
    if (entry) return { rooms, gaps, width, depth };
  }
}
const ft = (n: number) => `${Math.floor(Math.round(n) / 12)}'-${Math.round(n) % 12}"`;
type Look = { walls: 'black' | 'hollow' | 'grey'; sizes: 'rooms' | 'overall' | 'none' };
function svg(p: Plan, s: number, look: Look): string {
  const M = 60, line = 1.4 / s, out: string[] = [], add = (r: Rect, fill: string, stroke = 'none') => out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"/>`);
  const seg = (x1: number, y1: number, x2: number, y2: number) => out.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#222" stroke-width="${line}"/>`);
  const text = (x: number, y: number, size: number, t: string, more = '') => out.push(`<text x="${x}" y="${y}" font-size="${size}" font-family="Liberation Sans, DejaVu Sans, Arial" text-anchor="middle" fill="#222" ${more}>${t.replace(/"/g, '&quot;')}</text>`);
  add({ x: -OUT, y: -OUT, w: p.width + 2 * OUT, h: p.depth + 2 * OUT }, look.walls === 'black' ? '#111' : look.walls === 'grey' ? '#999' : '#fff', '#111');
  for (const { rect } of p.rooms) add(rect, '#fff', '#111');
  for (const { type, rect: r } of p.gaps) {
    const flat = r.w > r.h, e = line, cut = flat ? { x: r.x, y: r.y - e, w: r.w, h: r.h + 2 * e } : { x: r.x - e, y: r.y, w: r.w + 2 * e, h: r.h };
    add(cut, '#fff');
    if (type === 'window') { add(r, '#fff', '#222'); flat ? seg(r.x, r.y + r.h / 2, r.x + r.w, r.y + r.h / 2) : seg(r.x + r.w / 2, r.y, r.x + r.w / 2, r.y + r.h); }
    if (type === 'door' || type === 'entry') {
      const into = r.x < 0 || r.y < 0 ? 1 : r.x >= p.width || r.y >= p.depth ? -1 : R() < .5 ? 1 : -1, L = flat ? r.w : r.h, start = R() < .5; // hinge at the start or end
      if (flat) { const y = into > 0 ? r.y + r.h : r.y, h = start ? r.x : r.x + L, f = start ? r.x + L : r.x; seg(h, y, h, y + into * L); out.push(`<path d="M${h} ${y + into * L}A${L} ${L} 0 0 ${start === into > 0 ? 0 : 1} ${f} ${y}" fill="none" stroke="#666" stroke-width="${line}"/>`); }
      else { const x = into > 0 ? r.x + r.w : r.x, h = start ? r.y : r.y + L, f = start ? r.y + L : r.y; seg(x, h, x + into * L, h); out.push(`<path d="M${x + into * L} ${h}A${L} ${L} 0 0 ${start === into > 0 ? 1 : 0} ${x} ${f}" fill="none" stroke="#666" stroke-width="${line}"/>`); }
    }
  }
  for (const { name, rect: r } of p.rooms) {
    if (name === 'BATH') { add({ x: r.x, y: r.y, w: Math.min(30, r.w), h: Math.min(60, r.h) }, 'none', '#444'); out.push(`<ellipse cx="${r.x + r.w - 14}" cy="${r.y + r.h - 16}" rx="7" ry="10" fill="none" stroke="#444" stroke-width="${line}"/>`); }
    if (name === 'KITCHEN') { add({ x: r.x, y: r.y + r.h - 25, w: r.w * .8, h: 25 }, 'none', '#444'); add({ x: r.x + 12, y: r.y + r.h - 21, w: 26, h: 16 }, 'none', '#444'); }
    const size = Math.min(11, r.w / 9), sized = look.sizes === 'rooms' && name !== 'CLOSET' && name !== 'STORAGE';
    text(r.x + r.w / 2, r.y + r.h / 2, size, name);
    if (sized) text(r.x + r.w / 2, r.y + r.h / 2 + size * 1.3, size * .85, `${ft(r.w)} x ${ft(r.h)}`);
  }
  if (look.sizes === 'overall') { const y = p.depth + 30; seg(0, y, p.width, y); seg(0, y - 5, 0, y + 5); seg(p.width, y - 5, p.width, y + 5); text(p.width / 2, y + 14, 11, ft(p.width)); }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${(p.width + 2 * M) * s}" height="${(p.depth + 2 * M) * s}" viewBox="${-M} ${-M} ${p.width + 2 * M} ${p.depth + 2 * M}"><rect x="-99" y="-99" width="999" height="999" fill="#fff"/>${out.join('')}</svg>`;
}
const cases: [string, Look, { open?: boolean; photo?: boolean; small?: boolean }][] = [
  ['1', { walls: 'black', sizes: 'rooms' }, {}], ['2', { walls: 'hollow', sizes: 'rooms' }, {}], ['3', { walls: 'grey', sizes: 'overall' }, {}],
  ['4', { walls: 'black', sizes: 'none' }, {}], ['5', { walls: 'black', sizes: 'rooms' }, { photo: true }], ['6', { walls: 'black', sizes: 'rooms' }, { open: true, small: true }]];
for (const [id, look, { open, photo, small }] of cases) {
  const p = plan(open ? [4, 6] : [4, 7], Boolean(open)), W = p.width + 120, D = p.depth + 120, s = small ? 560 / W : Math.sqrt(1.15e6 / (W * D)); // a Claude page shrinks a picture to about 1.2 megapixels
  const flat = sharp(Buffer.from(svg(p, s, look))).greyscale(), { data, info } = await flat.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, truth = { ...p, scale: 1 / s, margin: 60, toPhoto: null as number[] | null };
  if (photo) { // a phone held a little crooked over paper, with a shadow, blur and noise
    const j = () => R() * .06, to = [[w * (.03 + j()), h * (.03 + j())], [w * (.97 - j()), h * (.02 + j())], [w * (.98 - j()), h * (.97 - j())], [w * (.02 + j()), h * (.98 - j())]] as [number, number][], from = [[0, 0], [w, 0], [w, h], [0, h]] as [number, number][];
    const shot = warp({ data, width: w, height: h }, homography(to, from), w, h, 120);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) shot.data[y * w + x] = Math.max(0, Math.min(255, shot.data[y * w + x]! * (.62 + .33 * x / w) + (R() - .5) * 16));
    truth.toPhoto = homography(from, to);
    await sharp(shot.data, { raw: { width: w, height: h, channels: 1 } }).blur(.9).jpeg({ quality: 72 }).toFile(`${pics}/${id}.jpg`);
  } else await sharp(data, { raw: { width: w, height: h, channels: 1 } }).png().toFile(`${pics}/${id}.png`);
  writeFileSync(`${answers}/${id}.json`, JSON.stringify(truth));
}

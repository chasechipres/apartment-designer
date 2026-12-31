// Furnishes rooms by trying places along the walls and keeping the best one that passes every check. No AI, so it works on the demo page too.
import { check } from '../../src/plan/checks.ts';
import { distance, footprint, overlap, rectPolygon, type Polygon } from '../../src/plan/geometry.ts';
import { Floor } from '../../src/plan/path.ts';
import { PIECES, against, standing } from '../../src/plan/pieces.ts';
import { WALLS, outdoors, run } from './draft.ts';
import type { Apartment, Fixed, PieceKind, Placed, Point, Rect, Room, Wall } from '../../src/plan/types.ts';

const STEP = 6, CLEAR = 26; // inches: how finely places are tried, and what stays free in front of a doorway (estimate)
const middle = (r: Rect): Point => [r.x + r.w / 2, r.y + r.h / 2];
const area = (r: Room) => r.rect.w * r.rect.h;
const face = (r: Rect, w: Wall) => w === 'top' ? r.y : w === 'left' ? r.x : w === 'right' ? r.x + r.w : r.y + r.h;
/** A spot in front of a placed piece: `along` its back, `front` of its center. */
const from = (p: Placed, along: number, front: number): Point => { const a = p.turn * Math.PI / 180; return [p.x + along * Math.cos(a) - front * Math.sin(a), p.y + along * Math.sin(a) + front * Math.cos(a)]; };
const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });

/** Doorways with the floor in front of them, which stays empty. */
const ways = (a: Apartment, clear = CLEAR): Polygon[] => [...a.openings, ...a.doors.map(d => d.gap)].map(g => rectPolygon(g.w < g.h ? { x: g.x - clear, y: g.y, w: g.w + 2 * clear, h: g.h } : { x: g.x, y: g.y - clear, w: g.w, h: g.h + 2 * clear }));

/** A kitchen along one wall, and a bathroom, where the plan only says which room is which. */
export function fittings(a: Apartment): Fixed[] {
  const out: Fixed[] = [], close = ways(a, 3), windows = a.windows.map(w => rectPolygon(grow(w, 6)));
  let doorways = ways(a);
  const box = (r: Room, w: Wall, start: number, long: number, deep: number): Rect => { const at = face(r.rect, w); return w === 'top' ? { x: start, y: at, w: long, h: deep } : w === 'bottom' ? { x: start, y: at - deep, w: long, h: deep } : w === 'left' ? { x: at, y: start, w: deep, h: long } : { x: at - deep, y: start, w: deep, h: long }; };
  const free = (b: Rect) => !doorways.some(d => overlap(d, rectPolygon(b))) && !out.some(o => overlap(rectPolygon(o.rect), rectPolygon(b)));
  const kitchen = a.rooms.filter(r => r.kind === 'kitchen').sort((p, q) => area(q) - area(p))[0] ?? a.rooms.filter(r => r.kind === 'living').sort((p, q) => area(q) - area(p))[0];
  if (kitchen) {
    let best: { w: Wall; start: number; long: number; score: number } | undefined;
    for (const near of [doorways, close]) if (!best) for (const w of WALLS) { doorways = near; const [low, high] = run(kitchen.rect, w); for (let start = low; start + 72 <= high; start += STEP) for (let long = Math.min(150, high - start); long >= 72; long -= 12) {
      const b = box(kitchen, w, start, long, 33);
      if (!free(b)) continue;
      const score = long + (windows.some(q => overlap(q, rectPolygon(b))) ? 20 : 0) - (start - low < 1 || high - start - long < 1 ? 0 : 40); // under a window, and in a corner
      if (!best || score > best.score) best = { w, start, long, score };
      break;
    } }
    if (best) {
      const { w, start, long } = best, atEnd = run(kitchen.rect, w)[1] - start - long < 1, put = (kind: Fixed['kind'], off: number, size: number, deep: number) => { out.push({ kind, back: w, rect: box(kitchen, w, atEnd ? start + long - off - size : start + off, size, deep) }); };
      put('fridge', 0, 34, 33); put('counter', 34, long - 34, 25); put('sink', 34 + (long - 34) * .42 - 15, 30, 21); put('range', Math.min(long - 32, 34 + (long - 34) * .82 - 15), 30, 25);
    }
  }
  doorways = ways(a);
  for (const r of a.rooms.filter(q => q.kind === 'bath')) for (const [kind, long, deep] of [['tub', 60, 30], ['toilet', 20, 28], ['vanity', 30, 21]] as const) {
    let best: { b: Rect; w: Wall; score: number } | undefined;
    for (const w of WALLS) { const [low, high] = run(r.rect, w); for (let start = low; start + long <= high + .1; start += 3) {
      const b = box(r, w, start, long, deep), front = box(r, w, start, long, deep + 21), corner = start - low < 1 || high - start - long < 3; // 21 in in front of a toilet or a sink, the usual minimum in US codes
      if (!free(b) || out.some(o => overlap(rectPolygon(o.rect), rectPolygon(front)))) continue;
      const score = (kind === 'tub' ? (corner ? 50 : 0) + (high - low - long < 6 ? 30 : 0) : -Math.min(...out.filter(o => ['tub', 'toilet'].includes(o.kind)).map(o => distance(rectPolygon(o.rect), rectPolygon(b))), 60));
      if (!best || score > best.score) best = { b, w, score };
    } }
    if (best) out.push({ kind, rect: best.b, back: best.w });
  }
  return out;
}

export function furnish(a: Apartment): Placed[] {
  const placed: Placed[] = [], doorways = ways(a), tall = a.windows.map(w => { const out = outdoors(a, w); return rectPolygon(w.w < w.h ? { x: out < 0 ? w.x : w.x - 20, y: w.y, w: w.w + 20, h: w.h } : { x: w.x, y: out < 0 ? w.y : w.y - 20, w: w.w, h: w.h + 20 }); });
  const spots = [...a.doors.filter(d => !d.entry), ...a.openings.map(gap => ({ gap }))].map(d => middle(d.gap)), entry = a.doors.find(d => d.entry);
  const fits = (more: Placed[]) => {
    for (const p of more) if (p.piece.kind !== 'rug' && doorways.some(d => overlap(d, footprint(p)))) return false;
    if (more.some(p => p.piece.h > 40 && p.piece.kind !== 'plant' && p.piece.kind !== 'lamp' && tall.some(t => overlap(t, footprint(p))))) return false;
    return check(a, [...placed, ...more]).length === 0;
  };
  const start: Point | undefined = entry ? [middle(entry.gap)[0] + entry.open[0] * 16, middle(entry.gap)[1] + entry.open[1] * 16] : spots[0];
  const open = (more: Placed[]) => { const floor = new Floor(a, [...placed, ...more]); return !start || spots.every(s => floor.way(start, s).length > 0); }; // everyone can still get everywhere
  /** Takes the best of many arrangements that fits and leaves a way through. */
  const take = (options: { put: Placed[]; score: number }[]): Placed[] | null => {
    let tries = 0;
    for (const o of options.sort((p, q) => q.score - p.score)) if (fits(o.put)) { if (open(o.put)) { placed.push(...o.put); return o.put; } if (++tries > 5) return null; }
    return null;
  };
  const along = (kind: PieceKind, r: Room, before = 0, after = 0) => WALLS.flatMap(w => { const [low, high] = run(r.rect, w), out: { p: Placed; w: Wall; low: number; high: number; start: number }[] = []; for (let s = low + before; s + PIECES[kind].w + after <= high + .1; s += STEP) out.push({ p: against(kind, w, face(r.rect, w), s), w, low, high, start: s }); return out; });
  const off = (n: number, want: number) => -Math.abs(n - want);

  const sleep = (r: Room) => {
    const bed = take(along('bed', r).flatMap(({ p, w, low, high, start }) => {
      const s = PIECES.nightstand.w, both = start - low >= s + 1 && high - start - p.piece.w >= s + 1, center = off(start + p.piece.w / 2, (low + high) / 2) / 4, stands = [start - s - 1, start + p.piece.w + 1].filter(q => q >= low - .1 && q + s <= high + .1).map(q => against('nightstand', w, face(r.rect, w), q));
      return [{ put: [p, ...stands], score: 40 * stands.length + center + (both ? 10 : 0) }, { put: [p, ...stands.slice(0, 1)], score: 30 + center }, { put: [p], score: center }];
    }));
    if (bed) take(along('dresser', r).map(({ p }) => ({ put: [p], score: off(distance(footprint(p), footprint(bed[0]!)), 40) })));
  };
  const sit = (r: Room) => {
    const group = take(along('sofa', r).flatMap(({ p, w, low, high, start }) => {
      const across: Wall = w === 'top' ? 'bottom' : w === 'bottom' ? 'top' : w === 'left' ? 'right' : 'left', deep = w === 'top' || w === 'bottom' ? r.rect.h : r.rect.w, coffee = standing('coffee', ...from(p, 0, 46.5), p.turn), rug = standing('rug', ...from(p, 0, 53.5), p.turn), base = off(deep, 150) / 4 + off(start + p.piece.w / 2, (low + high) / 2) / 20 + (start - low < 1 || high - start - p.piece.w < 1 ? -6 : 0);
      const screen = against('tv', across, face(r.rect, across), start + p.piece.w / 2 - PIECES.tv.w / 2);
      return [{ put: [rug, p, coffee, screen], score: 100 + base }, { put: [p, coffee, screen], score: 80 + base }, { put: [rug, p, coffee], score: 40 + base }, { put: [p, coffee], score: 30 + base }, { put: [p], score: base }];
    }));
    const sofa = group?.find(p => p.piece.kind === 'sofa');
    if (!sofa) return;
    take([-1, 1].flatMap(s => [62, 70, 54].map(along => ({ put: [standing('armchair', ...from(sofa, s * along, 72), sofa.turn + 180 + s * 65)], score: s * .1 - Math.abs(along - 62) }))));
    take([-1, 1].flatMap(s => [52, 56, 62].map(along => ({ put: [standing('lamp', ...from(sofa, s * along, -8))], score: -along }))));
  };
  const rest = (r: Room) => {
    if (r.kind === 'living') {
      const cook = a.fixed.find(f => f.kind === 'counter'), tables: { put: Placed[]; score: number }[] = [];
      for (let x = r.rect.x + 40; x <= r.rect.x + r.rect.w - 40; x += STEP) for (let y = r.rect.y + 40; y <= r.rect.y + r.rect.h - 40; y += STEP) tables.push({ put: [standing('table', x, y)], score: cook ? -Math.hypot(x - middle(cook.rect)[0], y - middle(cook.rect)[1]) : 0 });
      if (!placed.some(p => p.piece.kind === 'table')) take(tables);
      take(along('bookcase', r).map(({ p, low, high, start }) => ({ put: [p], score: -Math.min(start - low, high - start - p.piece.w) })));
    }
    if (!placed.some(p => p.piece.kind === 'desk')) take(along('desk', r).map(({ p, low, high, start }) => ({ put: [p], score: -Math.min(start - low, high - start - p.piece.w) + (tall.some(t => overlap(t, footprint(p))) ? 12 : 0) })));
    if (r.kind === 'living') take([[9, 9], [-9, 9], [9, -9], [-9, -9]].map(([u, v]) => { const x = u! > 0 ? r.rect.x + u! : r.rect.x + r.rect.w + u!, y = v! > 0 ? r.rect.y + v! : r.rect.y + r.rect.h + v!; return { put: [standing('plant', x, y)], score: -Math.min(200, ...a.windows.map(w => Math.hypot(x - middle(w)[0], y - middle(w)[1]))) }; }));
  };
  const beds = a.rooms.filter(r => r.kind === 'bedroom'), living = a.rooms.filter(r => r.kind === 'living').sort((p, q) => area(q) - area(p));
  if (!beds.length && living[0]) sleep(living[0]);
  if (living[0]) sit(living[0]);
  for (const r of beds.sort((p, q) => area(q) - area(p))) sleep(r);
  for (const r of [...living, ...beds]) rest(r);
  return placed;
}

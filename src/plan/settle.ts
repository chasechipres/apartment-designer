// Makes room: finds a whole layout where everything fits, moving as little as it can. It tries the spots a person would, like a back
// against a wall, a coffee table in front of the sofa and a TV across from it, and keeps the best few layouts as it goes.
import { chairs, doorOpens, PULL_OUT } from './checks.ts';
import { distance, ell, footprints, overlap, rectPolygon, type Polygon } from './geometry.ts';
import type { Apartment, Piece, PieceKind, Placed, Rect, Wall } from './types.ts';

/** One piece and what's known about where it should go. `from` is where it stands now, or where the piece it replaces stood. */
export interface Want { piece: Piece; from?: Placed; at?: Placed; wall?: Wall; near?: Rect; /** Someone asked for this one, so it goes first. */ asked?: boolean; /** It may not move. */ stays?: boolean }
const FEW = 7; // spots tried for each piece in each layout (an estimate of what still takes about a second on a phone)
const TURN: Record<Wall, number> = { top: 0, right: 90, bottom: 180, left: -90 }, WALLS = Object.keys(TURN) as Wall[];
const BACKED: PieceKind[] = ['sectional', 'sofa', 'bed', 'tv', 'desk', 'bookcase', 'dresser', 'sideboard', 'nightstand'], SERVED: PieceKind[] = ['tv', 'bookcase', 'dresser', 'sideboard'], TALL = 45;
// big things and what others gather round come first
const ORDER: PieceKind[] = ['bed', 'sectional', 'sofa', 'tv', 'table', 'desk', 'sideboard', 'dresser', 'bookcase', 'coffee', 'armchair', 'nightstand', 'lamp', 'plant', 'rug'];
const HEAVY: Partial<Record<PieceKind, number>> = { sofa: 1.6, sectional: 1.6, bed: 1.6, table: 1.3, desk: 1.3, tv: 1.3, lamp: .5, plant: .5, rug: .8, coffee: .5 };
const norm = (t: number) => ((t % 360) + 540) % 360 - 180, tenth = (n: number) => Math.round(n * 10) / 10;
export const seats = (p: Placed) => p.piece.kind === 'sofa' || p.piece.kind === 'sectional';
const turned = (a: number, b: number) => Math.abs(norm(a - b));
/** A spot in a piece's own directions: along its back, and out from its center. */
const from = (p: Placed, along: number, front: number): [number, number] => { const t = p.turn * Math.PI / 180; return [p.x + along * Math.cos(t) - front * Math.sin(t), p.y + along * Math.sin(t) + front * Math.cos(t)]; };
const inOwn = (p: Placed, x: number, y: number): [number, number] => { const t = p.turn * Math.PI / 180, dx = x - p.x, dy = y - p.y; return [dx * Math.cos(t) + dy * Math.sin(t), -dx * Math.sin(t) + dy * Math.cos(t)]; };
/** Where a coffee table belongs: in the open corner of an L-shaped sofa, or in front of a straight one. */
function middle(sofa: Placed, deep: number): [number, number] {
  const { w, d, kind } = sofa.piece, l = kind === 'sectional' ? ell(sofa.piece) : { seat: d, end: 0, side: 1 };
  void w; return from(sofa, -l.side * l.end / 2, -d / 2 + l.seat + 15 + deep / 2);
}
const facing = (x: number, y: number, tx: number, ty: number) => norm(Math.atan2(ty - y, tx - x) * 180 / Math.PI - 90); // the turn whose front looks at a spot
export function onWall(room: Rect, wall: Wall, piece: Piece, along: number): Placed {
  const out = piece.d / 2, turn = TURN[wall];
  return wall === 'top' ? { piece, x: along, y: room.y + out, turn } : wall === 'bottom' ? { piece, x: along, y: room.y + room.h - out, turn } : wall === 'left' ? { piece, x: room.x + out, y: along, turn } : { piece, x: room.x + room.w - out, y: along, turn };
}
/** Which wall a piece has its back against, if any. */
export const wallOf = (room: Rect, p: Placed): Wall | undefined => WALLS.find(w => { const q = onWall(room, w, p.piece, w === 'top' || w === 'bottom' ? p.x : p.y); return turned(q.turn, p.turn) < 3 && Math.hypot(q.x - p.x, q.y - p.y) < 4; });

/** How far this is from how people place such a piece, next to what's there already. */
function oddness(p: Placed, there: Placed[], a: Apartment, room: Rect): number {
  const sofa = there.find(seats), coffee = there.find(q => q.piece.kind === 'coffee'), { kind } = p.piece;
  let n = 0;
  if (BACKED.includes(kind)) {
    const wall = wallOf(room, p);
    if (!wall) n += kind === 'sofa' || kind === 'sectional' ? 9 : 16;
    if (p.piece.h > TALL && a.windows.some(w => footprints(p).some(s => distance(s, rectPolygon(w)) < 3))) n += 14; // in front of a window
    if (kind === 'bed' && wall === 'bottom') n += 8;
  }
  if (sofa && kind === 'tv') { const [u, v] = inOwn(sofa, p.x, p.y); n += Math.min(30, Math.abs(u) * .3) + (v < 50 ? 26 : 0) + turned(p.turn, sofa.turn + 180) / 9; }
  if (sofa && kind === 'coffee') { const [x, y] = middle(sofa, p.piece.d); n += Math.min(30, Math.hypot(p.x - x, p.y - y) * .7) + (turned(p.turn * 2, sofa.turn * 2) > 5 && p.piece.shape !== 'round' ? 6 : 0); }
  if (sofa && kind === 'rug') { const [x, y] = middle(sofa, 24); n += Math.min(16, Math.max(0, Math.hypot(p.x - x, p.y - y) - 14) * .6) + (turned(p.turn * 2, sofa.turn * 2) > 5 && p.piece.shape !== 'round' ? 5 : 0); }
  if (kind === 'armchair') { const to = coffee ?? sofa; if (to) { const far = Math.hypot(p.x - to.x, p.y - to.y); n += Math.min(12, Math.max(0, far - 62) * .3) + turned(p.turn, facing(p.x, p.y, to.x, to.y)) / 12; } }
  if (kind === 'lamp') { const by = there.filter(q => seats(q) || q.piece.kind === 'armchair' || q.piece.kind === 'bed'); if (by.length) n += Math.min(8, Math.min(...by.map(q => distance(footprints(p)[0]!, footprints(q)[0]!))) * .15); }
  if (kind === 'nightstand') { const bed = there.find(q => q.piece.kind === 'bed'); if (bed) n += Math.min(15, distance(footprints(p)[0]!, footprints(bed)[0]!) * .5); }
  const front = (of: Placed, by: Placed) => { const [u, v] = inOwn(of, by.x, by.y); return Math.abs(u) < of.piece.w / 2 && v > 0 && v < of.piece.d / 2 + 22; };
  if (['plant', 'lamp', 'armchair', 'nightstand'].includes(kind) && there.some(q => SERVED.includes(q.piece.kind) && front(q, p))) n += 14; // in front of doors, drawers or a screen
  if (SERVED.includes(kind) && there.some(q => q.piece.kind !== 'rug' && front(p, q))) n += 14;
  if (kind === 'plant' || kind === 'lamp') { const edge = Math.min(p.x - room.x, room.x + room.w - p.x, p.y - room.y, room.y + room.h - p.y); n += Math.min(6, Math.max(0, edge - 14) * .1); } // not in the middle of the floor
  return n;
}
function* spots(w: Want, there: Placed[], room: Rect, both: boolean): Generator<Placed> {
  const { piece } = w, { kind } = piece, sofa = there.find(seats), coffee = there.find(q => q.piece.kind === 'coffee');
  if (w.from && !w.at && !w.wall && !w.near) yield { ...w.from, piece };
  if (w.stays) return;
  const c = w.at ?? (w.wall || w.near ? undefined : w.from);
  if (c) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) yield { piece, x: c.x + i * 6, y: c.y + j * 6, turn: c.turn };
  if (kind === 'rug' && !sofa) return;
  if (w.at) return;
  if (BACKED.includes(kind)) for (const wall of w.wall ? [w.wall] : WALLS) {
    const [low, long] = wall === 'top' || wall === 'bottom' ? [room.x, room.w] : [room.y, room.h];
    if (long < piece.w) continue;
    for (const p of both && kind === 'sectional' ? [piece, { ...piece, side: piece.side === 'right' ? 'left' as const : 'right' as const }] : [piece]) for (let s = 0;; s = Math.min(s + 6, long - piece.w)) { yield onWall(room, wall, p, low + s + piece.w / 2); if (s >= long - piece.w) break; }
  }
  if (sofa && (kind === 'coffee' || kind === 'rug')) {
    const [x, y] = middle(sofa, kind === 'rug' ? 24 : piece.d);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const turn of [sofa.turn, sofa.turn + 90]) {
      const p = { piece, x: x + i * 5, y: y + j * 5, turn: norm(turn) }, half = Math.abs(norm(turn)) % 180 === 90 ? [piece.d / 2, piece.w / 2] : [piece.w / 2, piece.d / 2];
      yield kind === 'rug' && turn % 90 === 0 ? { ...p, x: Math.max(room.x + half[0]!, Math.min(room.x + room.w - half[0]!, p.x)), y: Math.max(room.y + half[1]!, Math.min(room.y + room.h - half[1]!, p.y)) } : p;
    }
  }
  if (kind === 'armchair' && (coffee ?? sofa)) { const t = coffee ?? sofa!; for (let i = 0; i < 24; i++) for (const far of [44, 52, 60, 70]) { const x = t.x + far * Math.cos(i * Math.PI / 12), y = t.y + far * Math.sin(i * Math.PI / 12); yield { piece, x, y, turn: Math.round(facing(x, y, t.x, t.y) / 5) * 5 }; } }
  const beside = [...there.filter(q => seats(q) || ['armchair', 'bed', 'desk'].includes(q.piece.kind)), ...w.near ? [{ x: w.near.x + w.near.w / 2, y: w.near.y + w.near.h / 2, turn: 0, piece: { w: w.near.w, d: w.near.h } as Piece }] : []];
  if (!BACKED.includes(kind) && kind !== 'rug' || w.near) for (const q of beside) for (const s of [-1, 1]) for (const front of [-q.piece.d / 2 + piece.d / 2 + 1, 0]) { const [x, y] = from(q, s * (q.piece.w / 2 + piece.w / 2 + 3), front); yield { piece, x, y, turn: kind === 'lamp' || kind === 'plant' ? 0 : q.turn }; }
  if (['lamp', 'plant', 'table', 'armchair', 'coffee'].includes(kind) || w.near) {
    const step = kind === 'table' ? 6 : 9, look = kind === 'table' || kind === 'lamp' || kind === 'plant' ? [0] : w.near ? [0, 90, 180, -90] : [w.from?.turn ?? 0];
    for (let x = room.x + Math.min(piece.w, piece.d) / 2 + 1; x < room.x + room.w; x += step) for (let y = room.y + Math.min(piece.w, piece.d) / 2 + 1; y < room.y + room.h; y += step) for (const turn of look) yield { piece, x, y, turn };
  }
}
/** What it costs to put a piece here: less is better. */
function price(p: Placed, w: Want, there: Placed[], a: Apartment, room: Rect): number {
  const off = (q: Placed) => Math.hypot(p.x - q.x, p.y - q.y), odd = oddness(p, there, a, room);
  if (w.at) return off(w.at) * .8 + odd * .3;
  if (w.near) return Math.min(...footprints(p).map(s => distance(s, rectPolygon(w.near!)))) * 1.2 + odd * .4;
  if (w.asked) return odd + (w.from ? off(w.from) * .06 : 0);
  if (!w.from) return odd;
  const moved = off(w.from), heavy = HEAVY[w.piece.kind] ?? 1, side = p.piece.side !== w.from.piece.side && w.from.piece.kind === 'sectional' ? 3 : 0;
  return odd + side + (moved > .5 || turned(p.turn, w.from.turn) > 1 ? heavy * (4 + moved * .07 + turned(p.turn, w.from.turn) / 30) : 0);
}
type Body = { shapes: Polygon[]; seats: Polygon[] };
const body = (p: Placed): Body => ({ shapes: p.piece.kind === 'rug' ? [] : footprints(p), seats: chairs(p) });
/**
 * A layout with every piece in it, in the order of `wants`, or null. `works` says whether there's room to walk. It also sees
 * the layout as it grows, so a dead end is left early. `many` is how many layouts it keeps on the way.
 */
export function settle(a: Apartment, wants: Want[], works: (next: Placed[]) => boolean, many = 30): Placed[] | null {
  const room = a.rooms[0]!.rect, fixed = a.fixed.filter(f => f.kind !== 'sink' && f.kind !== 'range').map(f => rectPolygon(f.rect));
  const order = wants.map((w, i) => ({ w, i })).sort((p, q) => Number(Boolean(q.w.stays)) - Number(Boolean(p.w.stays)) || Number(q.w.asked && !q.w.near && q.w.piece.kind !== 'rug') - Number(p.w.asked && !p.w.near && p.w.piece.kind !== 'rug') || ORDER.indexOf(p.w.piece.kind) - ORDER.indexOf(q.w.piece.kind));
  type State = { cost: number; at: Placed[]; bodies: Body[] };
  let states: State[] = [{ cost: 0, at: [], bodies: [] }];
  const doors = new Map<Placed, boolean>(), known = new Map<string, Placed>(); // the same piece in the same spot is one object, so what was worked out for it holds
  for (const [n, { w }] of order.entries()) {
    const next: State[] = [];
    for (const s of states) {
      const seen = new Set<string>(), tried: { p: Placed; cost: number }[] = [];
      for (const q of spots(w, s.at, room, !w.asked || !w.piece.side || !w.at)) {
        const p = { ...q, x: tenth(q.x), y: tenth(q.y), turn: norm(q.turn) }, k = `${n} ${p.x} ${p.y} ${p.turn} ${p.piece.side ?? ''}`;
        if (seen.has(k)) continue;
        const one = known.get(k) ?? p;
        known.set(k, one); seen.add(k); tried.push({ p: one, cost: price(one, w, s.at, a, room) });
      }
      tried.sort((x, y) => x.cost - y.cost);
      const kept: Placed[] = [];
      for (const { p, cost } of tried) {
        if (kept.length >= FEW) break;
        if (kept.some(q => turned(q.turn, p.turn) < 5 && q.piece.side === p.piece.side && Math.hypot(q.x - p.x, q.y - p.y) < (kept.length < 2 ? 5 : 12))) continue; // different ideas, not the same one twice
        const all = body(p), solid = [...all.shapes, ...all.seats], rug = p.piece.kind === 'rug';
        if (!(rug ? footprints(p) : all.shapes).every(f => f.every(([x, y]) => x >= room.x - .1 && y >= room.y - .1 && x <= room.x + room.w + .1 && y <= room.y + room.h + .1))) continue;
        if (solid.some(f => fixed.some(o => overlap(f, o)) || s.bodies.some(b => b.shapes.some(o => overlap(f, o)) || b.seats.some(o => overlap(f, o))))) continue;
        if (!rug && s.at.some((o, i) => p.piece.kind === 'table' ? s.bodies[i]!.shapes.some(f => distance(f, all.shapes[0]!) < PULL_OUT) : o.piece.kind === 'table' && all.shapes.some(f => distance(f, s.bodies[i]!.shapes[0]!) < PULL_OUT))) continue;
        if (!doors.has(p)) doors.set(p, a.doors.every(d => doorOpens(d, solid.map(shape => ({ name: '', shape }))).degrees >= 90));
        if (!doors.get(p)) continue;
        kept.push(p); next.push({ cost: s.cost + cost, at: [...s.at, p], bodies: [...s.bodies, all] });
      }
    }
    next.sort((x, y) => x.cost - y.cost);
    const free = ['rug', 'tv', 'coffee'].includes(w.piece.kind) && n < order.length - 1; // nobody walks into a rug, and the next piece's look covers the others
    states = [];
    for (const s of next) { if (states.length >= many) break; if (free || works(s.at)) states.push(s); }
    if (!states.length) return null;
  }
  const best = states[0]!; // the last piece was looked at with all the others in place
  return wants.map((_, i) => best.at[order.findIndex(o => o.i === i)]!);
}

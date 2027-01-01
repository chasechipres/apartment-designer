import { distance, footprint, footprints, overlap, rectPolygon, turnedBox, type Polygon } from './geometry.ts';
import type { Apartment, Door, Piece, Placed, Point } from './types.ts';

// Comfortable clearances in inches. They are common rules of thumb, not code requirements.
export const PULL_OUT = 30; // to pull out a chair and sit down
export const WALK = 30; // a path people use every day
const CHAIR = 17, DESK_CHAIR = 20; // estimates of a typical chair's footprint

export type Problem =
  | { type: 'outside'; piece: Placed }
  | { type: 'overlap'; piece: Placed; with: string }
  | { type: 'door'; door: Door; piece: Placed; opens: number; gap: number }
  | { type: 'chair'; piece: Placed; near: string; room: number };

interface Solid { name: string; shape: Polygon; owner?: Placed }

/** Whether a dining table is long enough for six chairs, with two on each long side. */
export const long = (p: Piece) => !p.own && p.kind === 'table' && p.shape !== 'round' && p.w >= 60 && p.w > p.d * 1.3;
/** Chairs that come with a table or a desk, tucked in. */
export function chairs(p: Placed): Polygon[] {
  if (p.piece.own) return []; // it's only what the picture showed
  if (p.piece.kind === 'desk') return [turnedBox(p.x, p.y, DESK_CHAIR, DESK_CHAIR, p.turn, 0, p.piece.d / 2 + 11)];
  if (p.piece.kind !== 'table') return [];
  if (long(p.piece)) return [...[-1, 1].flatMap(end => [-1, 1].map(side => turnedBox(p.x, p.y, CHAIR, CHAIR, p.turn, end * p.piece.w / 5, side * (p.piece.d / 2 + 9)))), ...[90, 270].map(turn => turnedBox(p.x, p.y, CHAIR, CHAIR, p.turn + turn, 0, p.piece.w / 2 + 9))];
  return [0, 90, 180, 270].map(turn => turnedBox(p.x, p.y, CHAIR, CHAIR, p.turn + turn, 0, (turn % 180 ? p.piece.w : p.piece.d) / 2 + 9));
}
const flat = (p: Placed) => p.piece.kind === 'rug'; // things stand on a rug and doors pass over it

function solids(apartment: Apartment, placed: Placed[]): Solid[] {
  return [
    ...placed.filter(p => !flat(p)).flatMap(p => [...footprints(p).map(shape => ({ name: p.piece.name, shape, owner: p })),
      ...chairs(p).map(shape => ({ name: `${p.piece.name} chair`, shape, owner: p }))]),
    ...apartment.fixed.filter(f => f.kind !== 'sink' && f.kind !== 'range').map(f => ({ name: f.kind, shape: rectPolygon(f.rect) })), // those two sit in the counter
  ];
}

/** How far a door opens before something stops it, in degrees, and what stops it. */
export function doorOpens(door: Door, blockers: { name: string; shape: Polygon; owner?: Placed }[]): { degrees: number; by?: Placed } {
  for (let degrees = 0; degrees < 90; degrees += .5) {
    const a = degrees * Math.PI / 180, [hx, hy] = door.hinge;
    const tip: Point = [hx + door.width * (door.closed[0] * Math.cos(a) + door.open[0] * Math.sin(a)),
      hy + door.width * (door.closed[1] * Math.cos(a) + door.open[1] * Math.sin(a))];
    const leaf: Polygon = [door.hinge, tip, [tip[0] + .01, tip[1] + .01]];
    const hit = blockers.find(b => overlap(leaf, b.shape));
    if (hit) return { degrees, by: hit.owner };
  }
  return { degrees: 90 };
}
/** The clear gap a door leaves when it stops at this angle. */
export const doorGap = (door: Door, degrees: number) => door.width * (1 - Math.cos(degrees * Math.PI / 180));

/** Everything wrong with a layout. An empty list means it all fits. */
export function check(apartment: Apartment, placed: Placed[]): Problem[] {
  const found: Problem[] = [], all = solids(apartment, placed);
  for (const p of placed) {
    const inside = apartment.rooms.some(({ rect: r }) => footprint(p).every(([x, y]) =>
      x >= r.x - .1 && y >= r.y - .1 && x <= r.x + r.w + .1 && y <= r.y + r.h + .1));
    if (!inside) found.push({ type: 'outside', piece: p });
  }
  const told = new Map<Placed, Set<unknown>>(); // a table and its chairs are one piece here, so each pair is told once
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i]!, b = all[j]!, other = b.owner ?? b.name;
    if (!a.owner || a.owner === b.owner || told.get(a.owner)?.has(other) || !overlap(a.shape, b.shape)) continue;
    told.set(a.owner, (told.get(a.owner) ?? new Set()).add(other));
    found.push({ type: 'overlap', piece: a.owner, with: b.owner?.piece.name ?? b.name });
  }
  for (const door of apartment.doors) {
    const { degrees, by } = doorOpens(door, all);
    if (degrees < 90 && by) found.push({ type: 'door', door, piece: by, opens: degrees, gap: doorGap(door, degrees) });
  }
  // a chair needs room behind the table edge to pull out
  for (const p of placed.filter(q => q.piece.kind === 'table' && !q.piece.own)) for (const other of placed) {
    if (other === p || flat(other)) continue;
    const room = gap(p.piece.shape === 'rectangular' ? footprint(p) : roundTable(p), other);
    if (room < PULL_OUT) found.push({ type: 'chair', piece: p, near: other.piece.name, room });
  }
  return found;
}
const gap = (from: Polygon, to: Placed) => Math.min(...footprints(to).map(s => distance(from, s)));
const roundTable = (p: Placed): Polygon => Array.from({ length: 24 }, (_, i) =>
  { const a = i * Math.PI / 12, t = p.turn * Math.PI / 180, u = p.piece.w / 2 * Math.cos(a), v = p.piece.d / 2 * Math.sin(a); return [p.x + u * Math.cos(t) - v * Math.sin(t), p.y + u * Math.sin(t) + v * Math.cos(t)] as Point; });

export type WayIn = { fits: true; legsOff: boolean } | { fits: false; door: number };
/** Whether a piece goes through the entry door on its side, end first: its two smaller sizes against the door's width. */
export function wayIn(apartment: Apartment, piece: Placed['piece']): WayIn {
  const door = Math.min(...apartment.doors.filter(d => d.entry).map(d => d.width)) - 1; // estimate: the stop takes about an inch
  if (piece.kind === 'bed' || piece.kind === 'sectional') return { fits: true, legsOff: false }; // these come in parts
  const through = (h: number) => [piece.w, piece.d, h].sort((a, b) => a - b)[0]! <= door;
  if (through(piece.h)) return { fits: true, legsOff: false };
  return piece.legs && through(piece.h - piece.legs) ? { fits: true, legsOff: true } : { fits: false, door };
}

import type { Piece, Placed, Point, Rect } from './types.ts';

export type Polygon = Point[];
export const rectPolygon = (r: Rect): Polygon => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];

/** A box of w by d, turned about (x, y). `along` and `front` shift it in the piece's own directions. */
export function turnedBox(x: number, y: number, w: number, d: number, turn: number, along = 0, front = 0): Polygon {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const at = (u: number, v: number): Point => [x + u * c - v * s, y + u * s + v * c];
  return [at(along - w / 2, front - d / 2), at(along + w / 2, front - d / 2), at(along + w / 2, front + d / 2), at(along - w / 2, front + d / 2)];
}
export const footprint = (p: Placed): Polygon => turnedBox(p.x, p.y, p.piece.w, p.piece.d, p.turn);
/** An L-shaped sofa: how deep its straight part is, how wide its long end is, and which side that's on (-1 is left as you face it). */
export const ell = (p: Pick<Piece, 'w' | 'd' | 'side'>) => ({ seat: Math.min(36, p.d * .62), end: Math.min(34, p.w * .4), side: p.side === 'right' ? 1 : -1 });
/** The floor a piece really takes, as convex shapes. Only an L-shaped sofa has two. */
export function footprints(p: Placed): Polygon[] {
  if (p.piece.kind !== 'sectional') return [footprint(p)];
  const { w, d } = p.piece, { seat, end, side } = ell(p.piece);
  return [turnedBox(p.x, p.y, w, seat, p.turn, 0, (seat - d) / 2), turnedBox(p.x, p.y, end, d - seat, p.turn, side * (w - end) / 2, seat / 2)];
}

/** Whether two convex shapes overlap by more than `slack`. Touching isn't overlapping. */
export function overlap(a: Polygon, b: Polygon, slack = 1e-6): boolean {
  for (const shape of [a, b]) for (let i = 0; i < shape.length; i++) {
    const [x1, y1] = shape[i]!, [x2, y2] = shape[(i + 1) % shape.length]!, length = Math.hypot(x2 - x1, y2 - y1);
    if (length === 0) continue;
    const nx = (y1 - y2) / length, ny = (x2 - x1) / length;
    const on = (s: Polygon) => s.map(([x, y]) => x * nx + y * ny), pa = on(a), pb = on(b);
    if (Math.max(...pa) <= Math.min(...pb) + slack || Math.max(...pb) <= Math.min(...pa) + slack) return false;
  }
  return true;
}

function toSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
/** How far a spot is from a convex shape, 0 inside it. */
export function away(x: number, y: number, s: Polygon): number {
  let best = Infinity, inside = true, side = 0;
  for (let i = 0; i < s.length; i++) {
    const a = s[i]!, b = s[(i + 1) % s.length]!, turn = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (turn * side < 0) inside = false;
    side ||= turn;
    best = Math.min(best, toSegment([x, y], a, b));
  }
  return inside ? 0 : best;
}
/** Shortest distance between two convex shapes, 0 when they touch or overlap. */
export function distance(a: Polygon, b: Polygon): number {
  if (overlap(a, b)) return 0;
  let best = Infinity;
  for (const [p, q] of [[a, b], [b, a]] as const) for (const point of p) for (let i = 0; i < q.length; i++)
    best = Math.min(best, toSegment(point, q[i]!, q[(i + 1) % q.length]!));
  return best;
}

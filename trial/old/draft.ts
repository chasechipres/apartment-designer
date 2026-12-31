// A plan as someone draws it: rooms that nearly touch, and marks for doors and windows near a wall. `settle` turns it into an apartment with real walls.
import type { Apartment, Door, Point, Rect, Room, RoomKind, Wall } from '../../src/plan/types.ts';

export type MarkKind = 'door' | 'open' | 'window';
/** Something in a wall. `into` and `hinge` turn a door the other way round. */
export interface Mark { id: string; kind: MarkKind; at: Point; width: number; into?: boolean; hinge?: boolean }
export interface Draft { name: string; rooms: Room[]; marks: Mark[] }
export interface Settled { apartment: Apartment; /** Marks with no wall to go in. */ lost: string[]; /** Pairs of rooms drawn over each other. */ over: [string, string][]; /** Where the top left of the apartment is in the drawing. */ from: Point }

const INSIDE = 5, OUTSIDE = 8; // how thick walls are, estimates for US apartments
const SNAP = 9; // edges this close are the two sides of one wall
const SAME = 3; // edges this close are one line that was read a little off (estimate)
const REACH = 24; // how far from a wall a mark may be
export const WALLS: Wall[] = ['top', 'right', 'bottom', 'left'];
export const USUAL: Record<MarkKind, number> = { door: 32, open: 48, window: 60 }; // common widths, estimates
const side = (r: Rect, w: Wall) => w === 'top' ? r.y : w === 'bottom' ? r.y + r.h : w === 'left' ? r.x : r.x + r.w;
const upright = (w: Wall) => w === 'left' || w === 'right';
/** From where to where a wall runs. */
export const run = (r: Rect, w: Wall): [number, number] => upright(w) ? [r.y, r.y + r.h] : [r.x, r.x + r.w];

interface Edge { at: number; low: boolean; from: number; to: number; set(v: number): void }
/** Two edges move as one when they line up, or when they are the two sides of one wall. Walls a little apart in different rooms stay apart. */
const joined = (a: Edge, b: Edge) => a.low === b.low ? Math.abs(a.at - b.at) <= SAME : Math.min(a.to, b.to) - Math.max(a.from, b.from) > SAME && Math.abs(a.at - b.at) <= SNAP && (a.low ? a.at - b.at : b.at - a.at) > -SAME;
const mean = (l: Edge[]) => l.reduce((s, e) => s + e.at, 0) / l.length;
/** Puts edges that belong together on one line, with a wall's thickness between the two sides. */
function line(edges: Edge[]) {
  const left = new Set(edges);
  for (const first of edges) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const e of group) for (const o of left) if (joined(e, o)) { left.delete(o); group.push(o); }
    const low = group.filter(e => e.low), high = group.filter(e => !e.low), both = low.length && high.length, middle = both ? (mean(low) + mean(high)) / 2 : mean(group), half = both ? INSIDE / 2 : 0;
    for (const e of group) e.set(Math.round((middle + (e.low ? half : -half)) * 2) / 2);
  }
}
/** The room on the other side of a wall at a place along it, or null for outside. */
function beyond(rooms: Room[], r: Room, w: Wall, along: number): Room | null {
  const at = side(r.rect, w), away = w === 'top' || w === 'left' ? -1 : 1, facing: Wall = w === 'top' ? 'bottom' : w === 'bottom' ? 'top' : w === 'left' ? 'right' : 'left';
  return rooms.find(o => { const gap = (side(o.rect, facing) - at) * away, [from, to] = run(o.rect, facing); return o !== r && gap > -1 && gap < SNAP + 1 && along >= from && along <= to; }) ?? null;
}
const PRIVATE: RoomKind[] = ['bedroom', 'bath', 'closet', 'kitchen', 'living', 'hall']; // a door opens into the first of the two

export function settle(draft: Draft): Settled {
  const rooms = draft.rooms.map(r => ({ ...r, rect: { ...r.rect } })), box = rooms.map(r => ({ l: r.rect.x, r: r.rect.x + r.rect.w, t: r.rect.y, b: r.rect.y + r.rect.h }));
  line(box.flatMap(b => [{ at: b.l, low: true, from: b.t, to: b.b, set: (v: number) => { b.l = v; } }, { at: b.r, low: false, from: b.t, to: b.b, set: (v: number) => { b.r = v; } }]));
  line(box.flatMap(b => [{ at: b.t, low: true, from: b.l, to: b.r, set: (v: number) => { b.t = v; } }, { at: b.b, low: false, from: b.l, to: b.r, set: (v: number) => { b.b = v; } }]));
  const left = Math.min(...box.map(b => b.l)), top = Math.min(...box.map(b => b.t));
  rooms.forEach((r, i) => { const b = box[i]!; r.rect = { x: b.l - left, y: b.t - top, w: b.r - b.l, h: b.b - b.t }; });
  const over: [string, string][] = [];
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const a = rooms[i]!.rect, b = rooms[j]!.rect;
    if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > .5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > .5) over.push([rooms[i]!.id, rooms[j]!.id]);
  }
  const doors: Door[] = [], windows: Rect[] = [], openings: Rect[] = [], lost: string[] = [], taken: Rect[] = [];
  for (const m of draft.marks) {
    const p: Point = [m.at[0] - left, m.at[1] - top], near = rooms.flatMap(r => WALLS.map(w => {
      const along = upright(w) ? p[1] : p[0], [from, to] = run(r.rect, w), off = Math.abs((upright(w) ? p[0] : p[1]) - side(r.rect, w)), past = Math.max(0, from - along, along - to), at = Math.min(to - 4, Math.max(from + 4, along));
      return { r, w, at, from, to, other: beyond(rooms, r, w, at), far: Math.hypot(off, past) };
    })).filter(c => c.far <= REACH && (m.kind === 'window' ? !c.other : m.kind === 'open' ? c.other : true)).sort((a, b) => a.far - b.far)[0];
    if (!near) { lost.push(m.id); continue; }
    const { r, w, other } = near, [low, high] = other ? [Math.max(near.from, run(other.rect, w)[0]), Math.min(near.to, run(other.rect, w)[1])] : [near.from, near.to], width = Math.min(m.width, high - low - (m.kind === 'open' ? 0 : 4));
    if (width < 18) { lost.push(m.id); continue; }
    const pad = m.kind === 'open' ? 0 : 2, start = Math.min(high - pad - width, Math.max(low + pad, near.at - width / 2)), face = side(r.rect, w), thick = other ? INSIDE : OUTSIDE, first = w === 'top' || w === 'left' ? face - thick : face;
    const gap: Rect = upright(w) ? { x: first, y: start, w: thick, h: width } : { x: start, y: first, w: width, h: thick };
    if (taken.some(t => t.x < gap.x + gap.w - .1 && gap.x < t.x + t.w - .1 && t.y < gap.y + gap.h - .1 && gap.y < t.y + t.h - .1)) { lost.push(m.id); continue; }
    taken.push(gap);
    if (m.kind === 'window') { windows.push(gap); continue; }
    if (m.kind === 'open') { openings.push(gap); continue; }
    let into = r;
    if (other && (PRIVATE.indexOf(other.kind) < PRIVATE.indexOf(r.kind)) !== Boolean(m.into)) into = other;
    // hung on the side closer to a corner, so it opens against a wall
    const [a, b] = run(into.rect, w), atStart = (start - a <= b - start - width) !== Boolean(m.hinge), line = into === r ? face : (w === 'top' || w === 'left' ? face - thick : face + thick), inward = (w === 'top' || w === 'left' ? 1 : -1) * (into === r ? 1 : -1), end = atStart ? start : start + width, way = atStart ? 1 : -1;
    doors.push({ id: m.id, gap, width, entry: !other, ...(upright(w) ? { hinge: [line, end], closed: [0, way], open: [inward, 0] } : { hinge: [end, line], closed: [way, 0], open: [0, inward] }) });
  }
  const width = Math.max(...rooms.map(r => r.rect.x + r.rect.w)), depth = Math.max(...rooms.map(r => r.rect.y + r.rect.h));
  return { apartment: { id: 'yours', name: draft.name, width, depth, rooms, openings, doors, windows, fixed: [] }, lost, over, from: [left, top] };
}
/** Which side of a window is outdoors: -1 for left or up, 1 for right or down. */
export function outdoors(a: Apartment, w: Rect): -1 | 1 {
  const x = w.x + w.w / 2, y = w.y + w.h / 2, up = w.w < w.h;
  return a.rooms.some(({ rect: r }) => up ? Math.abs(r.x - w.x - w.w) < 1 && y > r.y && y < r.y + r.h : Math.abs(r.y - w.y - w.h) < 1 && x > r.x && x < r.x + r.w) ? -1 : 1;
}

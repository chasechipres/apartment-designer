// Whether a product of another size still works in the room, next to everything that's already there.
import { check, wayIn, type Problem } from '../plan/checks.ts';
import { away, footprints, overlap, rectPolygon, turnedBox } from '../plan/geometry.ts';
import { Floor } from '../plan/path.ts';
import type { Apartment, Piece, Placed, Point, Rect } from '../plan/types.ts';

/** Puts another piece in the same spot. One that stood against a wall still does. */
export function replace(a: Apartment, old: Placed, piece: Piece): Placed {
  const t = old.turn * Math.PI / 180, behind = turnedBox(old.x, old.y, old.piece.w * .8, 3, old.turn, 0, -old.piece.d / 2 - 2), open = a.rooms.some(r => overlap(rectPolygon(r.rect), behind, 1)), out = open ? 0 : (piece.d - old.piece.d) / 2;
  return { ...old, piece, x: old.x - out * Math.sin(t), y: old.y + out * Math.cos(t) };
}
const PATH = 15, SQUEEZE = 9; // inches on each side: a 30 in path to walk every day, and 18 in to get to a seat. Rules of thumb, not code requirements
const say = (p: Problem, now?: Placed): string => {
  switch (p.type) {
    case 'outside': return 'Too big for this spot';
    case 'overlap': return `Runs into the ${(p.piece === now || !now ? p.with : p.piece.piece.name).toLowerCase()}`;
    case 'door': return `Stops ${p.door.entry ? 'the front door' : /^[a-z]+$/.test(p.door.id) ? `the ${p.door.id} door` : 'a door'} from opening`;
    case 'chair': return 'Too little room to pull out a chair';
  }
};
type Spots = { room: Rect; start: Point | undefined; spots: Point[] };
/** Whether people can still walk from the first doorway to the others, the kitchen and the windows on a path wide enough for every day, where they could before. */
export function walker(a: Apartment, was: Placed[]) {
  const seen = new Map<Rect, Spots>();
  return (next: Placed[], room: Rect): boolean => {
    let paths = seen.get(room);
    if (!paths) {
      const inside = (g: Rect): Point[] => { // a step into the room from an opening in its wall
        const x = g.x + g.w / 2, y = g.y + g.h / 2, step = PATH + 3;
        return g.w < g.h ? (y > room.y && y < room.y + room.h ? (Math.abs(g.x + g.w - room.x) < 1 ? [[room.x + step, y]] : Math.abs(g.x - room.x - room.w) < 1 ? [[room.x + room.w - step, y]] : []) : [])
          : x > room.x && x < room.x + room.w ? (Math.abs(g.y + g.h - room.y) < 1 ? [[x, room.y + step]] : Math.abs(g.y - room.y - room.h) < 1 ? [[x, room.y + room.h - step]] : []) : [];
      };
      const floor = new Floor(a, was, PATH), [start, ...spots] = [...a.doors.map(d => d.gap), ...a.openings, ...a.windows].flatMap(inside).map(s => floor.near(...s));
      seen.set(room, paths = { room, start, spots: start ? spots.filter(s => floor.way(start, s).length) : [] });
    }
    const { start, spots } = paths;
    if (!start) return true;
    const is = new Floor(a, next, PATH), solid = next.filter(p => p.piece.kind !== 'rug').flatMap(footprints);
    // the same spots have to be there still, and not just one nearby on this side of the piece. Furniture may stand at a window, and then nobody walks there
    return spots.every(s => { if (solid.some(f => away(s[0], s[1], f) < PATH)) return true; const end = is.way(start, s).at(-1); return end !== undefined && Math.hypot(end[0] - s[0], end[1] - s[1]) <= 12; });
  };
}
/** Whether people can get from the front door to every sofa, chair, table and bed. */
export function reachable(a: Apartment, next: Placed[]): boolean {
  const gap = a.doors.find(d => d.entry)?.gap, floor = new Floor(a, next, SQUEEZE);
  if (!gap) return true;
  const start = floor.near(gap.x + gap.w / 2, gap.y + gap.h / 2);
  const to = (p: Placed, along: number, front: number): Point => { const t = p.turn * Math.PI / 180; return [p.x + along * Math.cos(t) - front * Math.sin(t), p.y + along * Math.sin(t) + front * Math.cos(t)]; };
  const got = (at: Point) => { const s = floor.near(...at), end = floor.way(start, s).at(-1); return end !== undefined && Math.hypot(s[0] - at[0], s[1] - at[1]) < 16; };
  return next.every(p => { const { w, d, kind } = p.piece, f = d / 2 + 10, s = w / 2 + 10; switch (kind) {
    case 'sofa': case 'armchair': case 'sectional': return got(to(p, 0, f)) || got(to(p, -w / 4, f)) || got(to(p, w / 4, f)) || kind !== 'armchair' && (got(to(p, -s, d / 4)) || got(to(p, s, d / 4)));
    case 'desk': return got(to(p, 0, d / 2 + 34)) || got(to(p, 22, d / 2 + 16)) || got(to(p, -22, d / 2 + 16));
    case 'bed': return got(to(p, s, 0)) || got(to(p, -s, 0));
    case 'tv': case 'dresser': case 'sideboard': case 'bookcase': return got(to(p, 0, f)) || got(to(p, -w / 4, f)) || got(to(p, w / 4, f));
    default: return true;
  } });
}
/** Looks for what a change would break that works in the room as it `was`. */
export function checker(a: Apartment, was: Placed[]) {
  const before = new Map<Placed | undefined, Set<string>>(), walks = walker(a, was);
  /** `next` is the whole room after the change, `now` the piece that changed, and `old` what it was. Nothing means it fits. */
  return (next: Placed[], now: Placed, old?: Placed): string[] => {
    if (!before.has(old)) before.set(old, new Set(check(a, was).map(p => say(p, old))));
    const out = check(a, next).map(p => say(p, now)).filter(s => !before.get(old)!.has(s)), room = a.rooms.find(({ rect: r }) => now.x > r.x && now.x < r.x + r.w && now.y > r.y && now.y < r.y + r.h)?.rect;
    if (room && now.piece.kind !== 'rug' && !out.length && !walks(next, room)) out.push('Leaves less than 30 inches to walk past');
    if (!now.piece.own && !wayIn(a, now.piece).fits && (!old || wayIn(a, old.piece).fits)) out.push('May not go through the front door');
    return [...new Set(out)];
  };
}
/** What putting another piece in this one's place would break. */
export const troubles = (a: Apartment, layout: Placed[], index: number, now: Placed) => checker(a, layout)(layout.map((p, i) => i === index ? now : p), now, layout[index]);

// One visitor's own room: what they changed against the room the app opens on. Saved in their browser, undone, and carried to another
// device in this one form. Whatever comes back in, from a browser, a code or Claude, is checked here value by value.
import { check, wayIn } from '../plan/checks.ts';
import { distance, footprints, rectPolygon } from '../plan/geometry.ts';
import { PIECES } from '../plan/pieces.ts';
import { seats, settle, wallOf, type Want } from '../plan/settle.ts';
import { ownOf, ownPaints } from '../own/parts.ts';
import { SETUPS, type Setup } from '../own/setups.ts';
import type { Own, Piece, PieceKind, Placed, Rect, Shape, Wall } from '../plan/types.ts';
import { PARTS, colorFor, ownCoat, paintable, tint, type Colors } from '../scene/colors.ts';
import { SHOWN, STYLE_ORDER } from '../scene/home.ts';
import { CEILING } from '../scene/shell.ts';
import type { StyleId } from '../scene/styles.ts';
import { checker, reachable, replace, walker } from '../shop/fit.ts';

/** `ids` name the pieces by their number: the room's own first, then added ones, like `armchair 2`, and `own` or `own 2` for someone's own pieces. `edits` has null for a piece that's taken out. */
export interface Mine { style: StyleId; colors: Colors; ids: string[]; edits: Map<number, Placed | null> }
const MOST = 24; // pieces in the room at once, an estimate of what a phone still draws smoothly
const { apartment, layout: FIRST } = SHOWN, OWN: string[] = FIRST.map(p => p.piece.kind), room = apartment.rooms[0]!.rect;
const isKind = (k: string): k is PieceKind => Object.hasOwn(PIECES, k);
const kindOf = (id: string) => { const m = /^([a-z]+)(?: ([2-9]|1\d|2\d))?$/.exec(id); return m && isKind(m[1]!) ? m[1] as PieceKind : null; };
const isOwn = (id: string) => /^own(?: ([2-9]|1\d|2\d))?$/.test(id);
const nameFor = (id: string) => { if (isOwn(id)) return 'Your piece'; const n = / (\d+)$/.exec(id)?.[1], name = PIECES[kindOf(id)!].name; return n ? `${name} ${n}` : name; };
/** What people call a piece, by its id: `Coffee table`, `Floor lamp 2`. */
export const called = (id: string) => kindOf(id) || isOwn(id) ? nameFor(id) : id;
const isSide = (v: unknown): v is 'left' | 'right' => v === 'left' || v === 'right';
const isShape = (v: unknown): v is Shape => v === 'round' || v === 'oval' || v === 'rectangular';
const tenth = (n: number) => Math.round(n * 10) / 10;
const between = (v: unknown, low: number, high: number) => typeof v === 'number' && v >= low && v <= high ? tenth(v) : null; // false for NaN too

export const fresh = (): Mine => ({ style: STYLE_ORDER[0]!, colors: {}, ids: [...OWN], edits: new Map() });
/** Every piece as it stands in the room. */
export const shown = (m: Mine): (Placed | null)[] => m.ids.map((_, i) => m.edits.has(i) ? m.edits.get(i)! : FIRST[i] ?? null);
export const coats = (m: Mine) => new Map(shown(m).flatMap((p, i) => { const c = p ? (p.piece.own ? ownPaints(p.piece.own) : ownCoat(p.piece)) : {}; return Object.keys(c).length ? [[i, c] as const] : []; }));
const whole = (l: (Placed | null)[]) => l.filter(p => p !== null);

/** Someone's own piece as the room knows it. */
const ownPiece = (own: Own, size: Pick<Piece, 'w' | 'd' | 'h'>): Piece => ({ kind: own.like, name: own.name, ...size, own });
const LONG = Math.max(room.w, room.h);
/** A size someone's own piece can have: anything that stands in the room. */
export function ownSize(w: unknown, d: unknown, h: unknown): Pick<Piece, 'w' | 'd' | 'h'> | string {
  const [W, D, H] = [between(w, 1, LONG), between(d, 1, LONG), between(h, .2, CEILING)];
  return W !== null && D !== null && H !== null ? { w: W, d: D, h: H } : typeof h === 'number' && h > CEILING ? `It’s taller than the room, which is ${CEILING} inches high` : `A width and a depth can be 1 to ${LONG} inches, and a height up to ${CEILING}`;
}
/** Sizes a kind of piece can have, from half to nearly twice a typical one. Estimates. */
function sizes(kind: PieceKind, w: unknown, d: unknown, h: unknown): Pick<Piece, 'w' | 'd' | 'h'> | string {
  const p = PIECES[kind], [W, D, H] = [between(w, p.w * .5, p.w * 1.8), between(d, p.d * .5, p.d * 1.8), kind === 'rug' ? p.h : between(h, p.h * .5, p.h * 1.8)];
  const range = (n: number) => `${Math.ceil(n * .5)} to ${Math.floor(n * 1.8)}`;
  return W !== null && D !== null && H !== null ? { w: W, d: D, h: H } : `A ${p.name.toLowerCase()} can be ${range(p.w)} inches wide, ${range(p.d)} deep${kind === 'rug' ? '' : ` and ${range(p.h)} high`}`;
}

// ---- saving ----
type Saved = { style?: unknown; colors?: unknown; pieces?: unknown; /** Only in rooms saved before January 2027, when a piece could stand for a product. */ picks?: unknown };
/** The color and the form, when they aren't the usual ones. */
const tail = (p: Piece) => { const form = p.side ?? p.shape, own = form !== (PIECES[p.kind].side ?? PIECES[p.kind].shape); return [...(p.color || own ? [p.color ?? null] : []), ...(own ? [form] : [])]; };
export function write(m: Mine): Saved {
  const pieces = Object.fromEntries([...m.edits].filter(([i, p]) => p || i < OWN.length).map(([i, p]) => [m.ids[i]!, p ? [p.x, p.y, p.turn, p.piece.w, p.piece.d, p.piece.h, ...(p.piece.own ? [p.piece.own] : tail(p.piece))] : 0]));
  return { style: m.style, ...(Object.keys(m.colors).length && { colors: m.colors }), ...(m.edits.size && { pieces }) };
}
/** Takes what's right out of anything, and counts what it had to leave out. */
export function read(v: unknown): { mine: Mine; dropped: number } {
  const s = (v && typeof v === 'object' ? v : {}) as Saved, m = fresh(), entries = (o: unknown) => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o as Record<string, unknown>) : [];
  let dropped = 0;
  const style = STYLE_ORDER.find(id => id === s.style);
  if (style) m.style = style; else if (s.style !== undefined) dropped++;
  for (const [k, c] of entries(s.colors)) { const part = PARTS.find(p => p === k), color = part && colorFor(part, c); if (color) m.colors[part] = color; else dropped++; }
  for (const [id, e] of entries(s.pieces)) {
    const kind = kindOf(id), own = OWN.indexOf(id);
    if (e === 0 && own >= 0) { m.edits.set(own, null); continue; }
    const [x, y, turn, w, d, h, color, shape] = Array.isArray(e) ? e as unknown[] : [], built = isOwn(id) ? ownOf(color) : null, size = built ? ownSize(w, d, h) : kind && sizes(kind, w, d, h), at = [between(x, 0, apartment.width), between(y, 0, apartment.depth), between(turn, -180, 180)] as const;
    if (built && size && typeof size !== 'string' && !at.includes(null) && m.ids.length < MOST + OWN.length) {
      const p: Placed = { piece: ownPiece(built, size), x: at[0]!, y: at[1]!, turn: at[2]! };
      if (check(apartment, [p]).some(q => q.type === 'outside')) dropped++; else m.edits.set(m.ids.push(id) - 1, p);
      continue;
    }
    if (!kind || !size || typeof size === 'string' || at.includes(null) || m.ids.length >= MOST + OWN.length || (color !== undefined && color !== null && !tint(color)) || (shape !== undefined && !(PIECES[kind].side ? isSide(shape) : PIECES[kind].shape && isShape(shape)))) { dropped++; continue; }
    const p: Placed = { piece: { ...PIECES[kind], name: nameFor(id), ...size, ...(tint(color) && { color: tint(color)!.text }), ...(isShape(shape) && { shape }), ...(isSide(shape) && { side: shape }) }, x: at[0]!, y: at[1]!, turn: at[2]! };
    if (check(apartment, [p]).some(q => q.type === 'outside')) { dropped++; continue; }
    m.edits.set(own >= 0 ? own : m.ids.push(id) - 1, p);
  }
  const there = shown(m);
  for (const e of Array.isArray(s.picks) ? s.picks as unknown[] : []) { // the piece keeps the size and color of the product it stood for. The first version kept a piece's number
    const [id, v] = Array.isArray(e) ? e as unknown[] : [], i = typeof id === 'number' ? id : m.ids.indexOf(String(id)), p = there[i], f = (v && typeof v === 'object' ? v : null) as Partial<Record<'w' | 'd' | 'h' | 'shape' | 'color' | 'hex', unknown>> | null;
    const size = p && f && sizes(p.piece.kind, f.w ?? p.piece.w, f.d ?? p.piece.d, f.h ?? p.piece.h), color = p && f?.hex && paintable(p.piece) ? tint(`${String(f.color)} ${String(f.hex)}`) ?? tint(`own color ${String(f.hex)}`) : null;
    const now = p && size && typeof size !== 'string' ? replace(apartment, p, { ...p.piece, ...size, ...(p.piece.shape && isShape(f!.shape) && { shape: f!.shape }), ...(color && { color: color.text }) }) : null, at = now && { ...now, x: tenth(now.x), y: tenth(now.y) };
    if (at && !check(apartment, [at]).some(q => q.type === 'outside')) m.edits.set(i, at); else dropped++;
  }
  return { mine: m, dropped };
}
/** What doesn't fit in someone's room, for one that came from elsewhere. */
export function misfits(m: Mine): string[] {
  const now = whole(shown(m)), usual = new Set(check(apartment, FIRST).map(p => p.type));
  return [...new Set(check(apartment, now).filter(p => !usual.has(p.type)).map(p => p.piece.piece.name))];
}

// ---- a code to carry it to another device ----
const HEAD = 'apt1-', LONGEST = 60_000; // characters, far more than a full room takes
const through = async (bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream, most = Infinity) => {
  const from = new Blob([bytes]).stream().pipeThrough(by).getReader(), out: Uint8Array[] = [];
  for (let n = 0;;) { const { value, done } = await from.read(); if (done) break; out.push(value); if ((n += value.length) > most) { void from.cancel(); throw new Error('Too long'); } }
  return new Uint8Array(await new Blob(out as Uint8Array<ArrayBuffer>[]).arrayBuffer());
};
export async function pack(m: Mine): Promise<string> {
  const bytes = await through(new TextEncoder().encode(JSON.stringify(write(m))), new CompressionStream('deflate-raw'));
  return HEAD + btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
/** Reads a code, or a link with one in it. Throws with a plain message when it can't. */
export async function unpack(text: string): Promise<{ mine: Mine; dropped: number }> {
  const code = text.replace(/\s+/g, '').replace(/^.*#room=/, '');
  if (/^apt(?!1-)\d+-/.test(code)) throw new Error('That code is from a newer version of this page. Reload the page and try again.');
  if (code.startsWith(HEAD) && code.length < LONGEST) try {
    const v: unknown = JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(code.slice(HEAD.length).replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'), LONGEST * 4)));
    if (v && typeof v === 'object' && !Array.isArray(v)) return read(v);
  } catch { /* said below */ }
  throw new Error('That isn’t a whole apartment code. Copy it again and paste all of it.');
}

// ---- names ----
/** What each piece is called, as people see it, in small letters: `coffee table`, `floor lamp 2`. Null where one was taken out. */
export const names = (m: Mine): (string | null)[] => shown(m).map(p => p && p.piece.name.toLowerCase());
const plain = (v: unknown) => typeof v === 'string' ? v.trim().toLowerCase().replace(/^the /, '').slice(0, 40) : '';
/** Which piece a name means. Throws with a question when it could be two, and with what there is when it's none. */
function find(called: string, ids: string[], there: (Placed | null)[]): number {
  const all = ids.map((_, i) => there[i]?.piece.name.toLowerCase() ?? ''), exact = all.indexOf(called);
  if (exact >= 0 && called) return exact;
  const could = called ? all.flatMap((n, i) => n.split(/[ -]/).includes(called) || ids[i] === called && called !== 'table' && n ? [i] : []) : [];
  if (could.length === 1) return could[0]!;
  if (could.length) throw new Error(`"${called}" could be the ${could.map(i => all[i]).join(' or the ')}. Go by what they tapped, talked about last or have in view. If that doesn't settle it, ask them`);
  throw new Error(`There's no "${called}" in the room. There is: ${all.filter(Boolean).join(', ')}`);
}
const KINDS = new Map<string, PieceKind>(Object.values(PIECES).flatMap(p => [[p.name.toLowerCase(), p.kind], [p.kind, p.kind]] as [string, PieceKind][]));
const isWall = (v: unknown): v is Wall => v === 'top' || v === 'right' || v === 'bottom' || v === 'left';
const sideOf = (w: Rect): Wall => w.x < room.x ? 'left' : w.y < room.y ? 'top' : w.x >= room.x + room.w ? 'right' : 'bottom';
/** Where a piece stands, in words. */
export function where(p: Placed, all: (Placed | null)[]): string {
  const wall = wallOf(room, p), gap = (r: Rect) => Math.min(...footprints(p).map(s => distance(s, rectPolygon(r)))), window = apartment.windows.find(w => gap(w) < 16), others = all.flatMap(q => q && q !== p && q.piece.kind !== 'rug' && q.piece.kind !== p.piece.kind ? [{ q, d: Math.min(...footprints(p).flatMap(s => footprints(q).map(t => distance(s, t)))) }] : []).sort((a, b) => a.d - b.d);
  return [wall ? `against the ${wall} wall` : '', window ? `at the ${sideOf(window)} window` : '', others[0] && others[0].d < 30 ? `next to the ${others.slice(0, 2).filter(o => o.d < 30).map(o => o.q.piece.name.toLowerCase()).join(' and the ')}` : ''].filter(Boolean).join(', ') || 'in the open';
}

// ---- changing it ----
const FAR = 18, STEP = 3; // inches: how far from the spot asked for it looks for one that works before it moves other things (estimate)
const NEARBY = Array.from({ length: (2 * FAR / STEP + 1) ** 2 }, (_, i) => { const n = 2 * FAR / STEP + 1; return [(i % n) * STEP - FAR, Math.floor(i / n) * STEP - FAR] as const; }).filter(([x, y]) => Math.hypot(x, y) <= FAR).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const LESS = [.92, .85, .78, .7], PATIENCE = 3000; // how much smaller it tries a piece that has no place, and how many milliseconds it looks for something else that would work (estimates)
/** No layout works. `without` names one or two pieces that would have to go, if that helps. */
export class NoRoom extends Error { readonly without: string[]; constructor(without: string[], text: string) { super(text); this.without = without; } }
interface Job { i: number; id: string; old: Placed | null; piece: Piece; /** The spot asked for. */ at: Placed | null; wall?: Wall; near?: Rect; from?: Placed; /** Nothing about its place or size changes. */ same: boolean; sized: boolean; color: string }
/**
 * Moves, turns, resizes, recolors, adds or takes out pieces, all together or not at all. When something doesn't fit, other pieces move to make
 * room, unless `keep` names them. Throws with the reason when no layout works, and with what would, and then nothing has changed. Says what it did.
 * A new piece can also be a setup, by its name.
 */
export function arrange(m: Mine, list: unknown, keep: unknown = []): string[] {
  if (!Array.isArray(list) || !list.length || list.length > MOST) throw new Error(`Give a list of 1 to ${MOST} changes`);
  if (list.some(setupOf)) return setUp(m, list, Array.isArray(keep) ? keep : []);
  const ids = [...m.ids], base = shown(m), edits = new Map(m.edits), done: string[] = [], jobbed = new Set<number>(), out: { i: number; was: Placed }[] = [], jobs: Job[] = [];
  const now = [...base];
  const changes = (list as unknown[]).map(v => { const c = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; return { c, has: (k: string) => c[k] !== undefined && c[k] !== null }; });
  // what goes away first, so a new piece can have its place
  for (const { c } of changes) if (c.remove === true) {
    const i = find(plain(c.id), ids, base);
    if (jobbed.has(i)) throw new Error(`"${plain(c.id)}" is in the list twice`);
    jobbed.add(i); out.push({ i, was: now[i]! }); edits.set(i, null); done.push(`took out ${now[i]!.piece.name.toLowerCase()}`);
  }
  for (const { c, has } of changes) {
    if (c.remove === true) continue;
    let i: number;
    const built = has('own') ? ownOf(c.own) : null, add = has('add') || built && !has('id');
    if (has('own') && !built) throw new Error('There’s no piece of furniture in that');
    if (add && built) {
      let n = 1; i = ids.indexOf('own');
      while (i >= 0 && (base[i] || jobbed.has(i))) i = ids.indexOf(`own ${++n}`);
      if (i < 0) { i = ids.push(n === 1 ? 'own' : `own ${n}`) - 1; base.push(null); now.push(null); }
    } else if (has('add')) {
      const kind = KINDS.get(plain(c.add));
      if (!kind) throw new Error(`Can't add "${plain(c.add)}". There are only these: ${[...Object.values(PIECES), ...SETUPS].map(p => p.name.toLowerCase()).join(', ')}`);
      let n = 1; i = ids.indexOf(kind);
      while (i >= 0 && (base[i] || jobbed.has(i)) || (i < 0 && n === 1 && OWN.includes(kind))) i = ids.indexOf(`${kind} ${++n}`);
      if (i < 0) { i = ids.push(n === 1 ? kind : `${kind} ${n}`) - 1; base.push(null); now.push(null); }
    } else {
      i = find(plain(c.id), ids, base);
      if (jobbed.has(i)) throw new Error(`"${plain(c.id)}" is in the list twice`);
    }
    jobbed.add(i);
    if (built) { const taken = new Set([...base.flatMap((p, k) => p && k !== i ? [p.piece.name.toLowerCase()] : []), ...jobs.map(j => j.piece.name.toLowerCase())]), { name } = built; for (let k = 2; taken.has(built.name.toLowerCase()); k++) built.name = `${name} ${k}`; }
    const old = add ? null : base[i]!, kind = old?.piece.kind ?? built?.like ?? kindOf(ids[i]!)!, from = old?.piece ?? (built ? ownPiece(built, { w: 0, d: 0, h: 0 }) : { ...PIECES[kind], name: nameFor(ids[i]!) }), id = from.name.toLowerCase(), resized = ['width', 'depth', 'height', 'shape', 'side'].some(has);
    if (built && old && !from.own) throw new Error(`The ${id} isn't a piece of their own`);
    const size = (from.own ? ownSize : sizes.bind(null, kind))(has('width') ? c.width : from.w, has('depth') ? c.depth : from.d, has('height') ? c.height : from.h), color = has('color') ? tint(c.color) : null;
    if (typeof size === 'string') throw new Error(size);
    if (size.h > CEILING) throw new Error(`The room is ${CEILING} inches high. Nothing was changed`);
    if (has('color') && !color) throw new Error('Write a color as a name and a hex, like "dark green #2F4A3A"');
    if (has('shape') && !(from.shape && isShape(c.shape))) throw new Error(from.shape ? 'A shape is round, oval or rectangular' : `The ${id} has only one shape`);
    if (has('side') && !(from.side && isSide(c.side))) throw new Error(from.side ? 'A side is left or right' : `Only an L-shaped sofa has a side`);
    if (color && !paintable(from)) throw new Error(from.own ? `The ${id} is a piece of their own, built from parts. To change its color or look, they can tap it and type what's wrong with it` : `The ${id} has no color to change`);
    // rebuilt, the room treats it as before
    const piece: Piece = { ...from, ...(built && old && { name: built.name, own: { ...built, like: from.own!.like } }), ...size, ...(color && { color: color.text }), ...(isShape(c.shape) && { shape: c.shape }), ...(isSide(c.side) && { side: c.side }) }, moved = has('x') || has('y') || has('turn');
    // a new piece may take the place of one like it that goes away in the same request
    const gone = old ? undefined : out.find(o => seats(o.was) && (kind === 'sofa' || kind === 'sectional') || o.was.piece.kind === kind || built)?.was, stood = old ?? gone;
    const x = has('x') ? between(c.x, -FAR, apartment.width + FAR) : stood?.x ?? null, y = has('y') ? between(c.y, -FAR, apartment.depth + FAR) : stood?.y ?? null, turn = has('turn') ? between(c.turn, -360, 360) : stood?.turn ?? 0;
    if ((has('x') || has('y') || has('turn')) && (x === null || y === null || turn === null)) throw new Error(`Give ${id} x from 0 to ${apartment.width}, y from 0 to ${apartment.depth} and turn in degrees, or leave them all out and the page finds a good spot`);
    if (has('wall') && !isWall(c.wall)) throw new Error('A wall is top, right, bottom or left');
    const by = has('near') ? beside(plain(c.near), ids, base, now) : null;
    const at = moved ? { piece, x: x!, y: y!, turn: (turn! + 540) % 360 - 180 } : null;
    jobs.push({ i, id, old, piece, at: isWall(c.wall) || by ? null : at ?? (old && resized ? replace(apartment, old, piece) : null), same: Boolean(old) && !moved && !resized && !has('wall') && !by, sized: has('width') || has('depth'), color: color?.name ?? '', ...(isWall(c.wall) && { wall: c.wall }), ...(by && { near: by }), ...(stood && { from: replace(apartment, stood, piece) }) });
  }
  if (base.filter((p, i) => p && !out.some(o => o.i === i)).length + jobs.filter(j => !j.old).length > MOST) throw new Error(`The room can hold ${MOST} pieces at most. Nothing was changed`);
  const fixed = new Set((Array.isArray(keep) ? keep : []).map(k => find(plain(k), ids, base))), fits = checker(apartment, whole(now)), walks = walker(apartment, whole(now));
  const still = now.flatMap((p, i) => p && !jobbed.has(i) ? [{ p, i }] : []);
  /** Each piece at its spot or close to it, with everything else where it is. */
  const simply = (): Map<number, Placed> | null => {
    const at = new Map<number, Placed>(), placed: Placed[] = [];
    for (const j of jobs) {
      if (!j.at && !j.same) return null;
      const want = j.at ?? { ...j.old!, piece: j.piece };
      const spot = (j.same ? [[0, 0] as const] : NEARBY).map(([dx, dy]) => ({ ...want, x: tenth(want.x + dx), y: tenth(want.y + dy) })).find(s => j.same || inside(s) && !fits([...still.map(q => q.p), ...placed, s], s, now[j.i] ?? undefined).length);
      if (!spot) return null;
      at.set(j.i, spot); placed.push(spot);
    }
    // moving a sofa takes what belongs to it along, so that isn't a small change
    return jobs.some(j => !j.same && j.at && seats(j.at) && (!j.old || Math.hypot(at.get(j.i)!.x - j.old.x, at.get(j.i)!.y - j.old.y) > 24 || at.get(j.i)!.turn !== j.old.turn)) ? null : at;
  };
  /** A whole new layout, without the pieces in `less`, and with what was asked for made smaller. */
  const anew = (scale = 1, less: number[] = [], many?: number): Map<number, Placed> | null => {
    const rest = still.filter(q => !less.includes(q.i)), mine = jobs.map(j => ({ ...j, piece: scaled(j, scale) }));
    const wants: Want[] = [...mine.map(j => j.same ? { piece: j.piece, from: now[j.i]!, asked: true, stays: true } : { piece: j.piece, asked: true, ...(j.at && { at: { ...j.at, piece: j.piece } }), ...(j.wall && { wall: j.wall }), ...(j.near && { near: j.near }), ...(j.from && { from: j.from }) }), ...rest.map(q => ({ piece: q.p.piece, from: q.p, stays: fixed.has(q.i) }))];
    const got = settle(apartment, wants, next => walks(next, room) && reachable(apartment, next), many);
    if (!got) return null;
    const at = new Map<number, Placed>();
    mine.forEach((j, k) => at.set(j.i, j.same ? { ...j.old!, piece: j.piece } : got[k]!));
    rest.forEach((q, k) => { const p = got[mine.length + k]!; if (p.x !== q.p.x || p.y !== q.p.y || p.turn !== q.p.turn || p.piece.side !== q.p.piece.side) at.set(q.i, { ...p, piece: { ...base[q.i]!.piece, ...(p.piece.side && { side: p.piece.side }) } }); });
    return at;
  };
  const scaled = (j: Job, k: number): Piece => { if (k === 1 || j.same || j.piece.kind === 'bed' || j.piece.own || j.old && !j.sized) return j.piece; const s = sizes(j.piece.kind, tenth(j.piece.w * k), tenth(j.piece.d * k), j.piece.h); return typeof s === 'string' ? j.piece : { ...j.piece, ...s }; };
  const stuck = jobs.find(j => !j.same && !j.piece.own && !wayIn(apartment, j.piece).fits && (!j.old || wayIn(apartment, j.old.piece).fits));
  if (stuck) throw new Error(`The ${stuck.id} wouldn't go through the front door at that size: one of its sides has to be under ${Math.floor(apartment.doors.find(d => d.entry)!.width - 1)} inches. Nothing was changed`);
  const until = performance.now() + PATIENCE, late = () => performance.now() > until;
  let at = simply() ?? anew() ?? anew(1, [], 120), smaller = false;
  // nobody said how big a new piece should be, so a smaller one is fine. A size someone asked for stays, and then this only says what would work
  if (!at && jobs.some(j => !j.same && (!j.old || j.sized) && j.piece.kind !== 'bed' && !j.piece.own)) for (const k of LESS) { const less = late() ? null : anew(k); if (!less) continue; if (jobs.some(j => j.sized && !j.same)) throw new Error(`There's no room for that size, even with the other pieces moved. This size would work: ${jobs.filter(j => !j.same).map(j => `${j.id} ${less.get(j.i)!.piece.w} wide, ${less.get(j.i)!.piece.d} deep`).join('; ')}. Nothing was changed. Offer them that`); at = less; smaller = true; break; }
  if (!at) {
    // what would have to go, one piece or two, smaller ones first
    const free = still.filter(q => !fixed.has(q.i) && !['rug', 'plant', 'lamp'].includes(q.p.piece.kind)).sort((a, b) => a.p.piece.w * a.p.piece.d - b.p.piece.w * b.p.piece.d).map(q => q.i), called = (i: number) => base[i]!.piece.name.toLowerCase();
    const without = [...free.map(i => [i]), ...free.flatMap((i, k) => free.slice(k + 1).map(j => [i, j]))].find(some => !late() && anew(1, some));
    throw new NoRoom(without?.map(called) ?? [], `No layout works, even with the other pieces moved: ${jobs.filter(j => !j.same).map(j => j.id).join(', ')} would leave too little room to walk, sit or open the door. Nothing was changed. ${without ? `It would work without the ${without.map(called).join(' and the ')}. Offer them that, and ask first` : 'Offer something smaller, or to take something out'}`);
  }
  const made = ids.map((_, i) => at.get(i) ?? (out.some(o => o.i === i) ? null : base[i] ?? null));
  for (const [i, p] of at) edits.set(i, p);
  const tell = (i: number) => { const p = made[i]!; return `x ${p.x}, y ${p.y}, turn ${p.turn}, ${p.piece.w} wide, ${p.piece.d} deep, ${where(p, made)}`; };
  for (const j of jobs) {
    const p = at.get(j.i)!, off = j.at ? Math.round(Math.hypot(p.x - j.at.x, p.y - j.at.y)) : 0;
    done.push(`${j.old ? '' : 'added '}${j.id}: ${tell(j.i)}${j.color ? `, ${j.color}` : ''}${smaller && !j.old ? ' (smaller than usual, so that it fits)' : ''}${off > 1 ? ` (${off} inches from the spot asked for, where it didn't fit)` : ''}`);
  }
  for (const i of at.keys()) if (!jobbed.has(i)) done.push(`moved to make room: ${base[i]!.piece.name.toLowerCase()}: ${tell(i)}. It was ${where(now[i]!, now)}`);
  Object.assign(m, { ids, edits });
  return done;
}
const setupOf = (c: unknown): Setup | undefined => { const { add, remove } = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>; return remove === true ? undefined : SETUPS.find(s => s.name.toLowerCase() === plain(add)); };
/** Everything else on the list, then each setup piece by piece: the first one where it was asked for, and the others beside it. All of it or nothing, like `arrange`. */
function setUp(m: Mine, list: unknown[], keep: unknown[]): string[] {
  const t: Mine = { ...m, ids: [...m.ids], edits: new Map(m.edits) }, others = list.filter(c => !setupOf(c)), done = others.length ? arrange(t, others, keep) : [];
  for (const c of list) {
    const setup = setupOf(c);
    if (!setup) continue;
    const asked = Object.fromEntries(Object.entries(c as object).filter(([k, v]) => v !== null && v !== undefined && !['add', 'id', 'own'].includes(k))), stays = [...keep], was = shown(t);
    const out = was.find(p => p && !p.piece.own && p.piece.kind === setup.instead && !keep.some(k => plain(k) === p.piece.name.toLowerCase())), [one, ...beside] = setup.items;
    const add = (item: object, also: object[] = []) => { const before = shown(t); done.push(...arrange(t, [item, ...also], stays)); const p = shown(t).find((q, i) => q && !before[i])!; stays.push(p.piece.name); return p; };
    const { near, ...rest } = one, placed = ['wall', 'near', 'x', 'y', 'turn'].some(k => k in asked), first = add({ ...rest, ...(near && !placed && { near }), ...asked }, out ? [{ id: out.piece.name, remove: true }] : []), a = first.turn * Math.PI / 180;
    for (const { off: [along, front] = [0, 0], ...item } of beside) add({ ...item, x: first.x + along * Math.cos(a) - front * Math.sin(a), y: first.y + along * Math.sin(a) + front * Math.cos(a), turn: first.turn });
  }
  Object.assign(m, { ids: t.ids, edits: t.edits });
  return done;
}
/**
 * Makes a room fit together again after pieces in `back` went back to where they were. Moves as little as it can, those last, and names what
 * else moved. Throws when nothing works.
 */
export function settleIn(m: Mine, back: string[]): string[] {
  const now = shown(m), all = now.flatMap((p, i) => p ? [{ p, i }] : []), usual = new Set(check(apartment, FIRST).map(p => p.type)), walks = walker(apartment, FIRST), room0 = whole(now);
  if (!check(apartment, room0).some(p => !usual.has(p.type)) && walks(room0, room) && reachable(apartment, room0)) return [];
  const works = (next: Placed[]) => walks(next, room) && reachable(apartment, next), wants = (held: boolean): Want[] => all.map(({ p, i }) => ({ piece: p.piece, from: p, ...(held && back.includes(m.ids[i]!) && { stays: true }) }));
  const got = settle(apartment, wants(true), works) ?? settle(apartment, wants(false), works) ?? settle(apartment, wants(false), works, 120);
  if (!got) throw new Error('That doesn’t fit with what’s in the room now');
  return all.flatMap(({ p, i }, k) => {
    const q = got[k]!;
    if (q.x === p.x && q.y === p.y && q.turn === p.turn && q.piece.side === p.piece.side) return [];
    m.edits.set(i, { ...q, piece: { ...p.piece, ...(q.piece.side && { side: q.piece.side }) } });
    return [m.ids[i]!];
  });
}
const inside = (p: Placed) => p.x >= room.x && p.y >= room.y && p.x <= room.x + room.w && p.y <= room.y + room.h;
/** What `near` names: a piece, or a window, the front door or the kitchen. */
function beside(what: string, ids: string[], base: (Placed | null)[], now: (Placed | null)[]): Rect {
  const window = /^(left|top|bottom|right) window$/.exec(what)?.[1], w = window && apartment.windows.find(q => sideOf(q) === window);
  if (w) return w;
  if (what === 'front door') return apartment.doors.find(d => d.entry)!.gap;
  if (what === 'kitchen') return apartment.fixed.find(f => f.kind === 'counter')!.rect;
  const p = now[find(what, ids, base)]!, all = footprints(p).flat(), x = all.map(q => q[0]), y = all.map(q => q[1]);
  return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) };
}

// One visitor's own room: what they changed against the room the app opens on. Saved in their browser, undone, and carried to another
// device in this one form. Whatever comes back in, from a browser, a code or Claude, is checked here value by value.
import { check } from '../plan/checks.ts';
import { PIECES } from '../plan/pieces.ts';
import type { Piece, PieceKind, Placed, Shape } from '../plan/types.ts';
import { PARTS, colorFor, tint, type Colors } from '../scene/colors.ts';
import { SHOWN, STYLE_ORDER } from '../scene/home.ts';
import type { StyleId } from '../scene/styles.ts';
import { checker, replace } from '../shop/fit.ts';
import { coat, ownCoat, paintable, revive, sized, type Found } from '../shop/links.ts';

/** `ids` name the pieces by their number: the room's own first, then added ones, like `armchair 2`. `edits` has null for a piece that's taken out. */
export interface Mine { style: StyleId; colors: Colors; budget: number | null; ids: string[]; edits: Map<number, Placed | null>; picks: Map<number, Found> }
const MOST = 24; // pieces in the room at once, an estimate of what a phone still draws smoothly
const { apartment, layout: FIRST } = SHOWN, OWN: string[] = FIRST.map(p => p.piece.kind), room = apartment.rooms[0]!.rect;
const isKind = (k: string): k is PieceKind => Object.hasOwn(PIECES, k);
const kindOf = (id: string) => { const m = /^([a-z]+)(?: ([2-9]|1\d|2\d))?$/.exec(id); return m && isKind(m[1]!) ? m[1] as PieceKind : null; };
const nameFor = (id: string) => { const n = / (\d+)$/.exec(id)?.[1], name = PIECES[kindOf(id)!].name; return n ? `${name} ${n}` : name; };
const isShape = (v: unknown): v is Shape => v === 'round' || v === 'oval' || v === 'rectangular';
const tenth = (n: number) => Math.round(n * 10) / 10;
const between = (v: unknown, low: number, high: number) => typeof v === 'number' && v >= low && v <= high ? tenth(v) : null; // false for NaN too

export const fresh = (): Mine => ({ style: STYLE_ORDER[0]!, colors: {}, budget: null, ids: [...OWN], edits: new Map(), picks: new Map() });
/** Every piece as it's drawn, before any product takes its place. */
export const drawn = (m: Mine): (Placed | null)[] => m.ids.map((_, i) => m.edits.has(i) ? m.edits.get(i)! : FIRST[i] ?? null);
const picked = (p: Placed, f: Found | undefined) => f ? replace(apartment, p, sized(p.piece, f)) : p;
/** Every piece as it stands in the room, with the products someone picked. */
export const shown = (m: Mine) => drawn(m).map((p, i) => p && picked(p, m.picks.get(i)));
export const coats = (m: Mine) => new Map(drawn(m).flatMap((p, i) => { const f = m.picks.get(i), c = p ? (f ? coat(p.piece, f) : ownCoat(p.piece)) : {}; return Object.keys(c).length ? [[i, c] as const] : []; }));
const whole = (l: (Placed | null)[]) => l.filter(p => p !== null);

/** Sizes a kind of piece can have, from half to nearly twice a typical one. Estimates. */
function sizes(kind: PieceKind, w: unknown, d: unknown, h: unknown): Pick<Piece, 'w' | 'd' | 'h'> | string {
  const p = PIECES[kind], [W, D, H] = [between(w, p.w * .5, p.w * 1.8), between(d, p.d * .5, p.d * 1.8), kind === 'rug' ? p.h : between(h, p.h * .5, p.h * 1.8)];
  const range = (n: number) => `${Math.ceil(n * .5)} to ${Math.floor(n * 1.8)}`;
  return W !== null && D !== null && H !== null ? { w: W, d: D, h: H } : `A ${p.name.toLowerCase()} can be ${range(p.w)} inches wide, ${range(p.d)} deep${kind === 'rug' ? '' : ` and ${range(p.h)} high`}`;
}

// ---- saving ----
type Saved = { style?: unknown; colors?: unknown; budget?: unknown; pieces?: unknown; picks?: unknown };
export function write(m: Mine): Saved {
  const pieces = Object.fromEntries([...m.edits].filter(([i, p]) => p || i < OWN.length).map(([i, p]) => [m.ids[i]!, p ? [p.x, p.y, p.turn, p.piece.w, p.piece.d, p.piece.h, ...(p.piece.color || p.piece.shape !== PIECES[p.piece.kind].shape ? [p.piece.color ?? null] : []), ...(p.piece.shape !== PIECES[p.piece.kind].shape ? [p.piece.shape] : [])] : 0]));
  return { style: m.style, ...(Object.keys(m.colors).length && { colors: m.colors }), ...(m.budget !== null && { budget: m.budget }), ...(m.edits.size && { pieces }), ...(m.picks.size && { picks: [...m.picks].map(([i, f]) => [m.ids[i]!, f]) }) };
}
/** Takes what's right out of anything, and counts what it had to leave out. */
export function read(v: unknown): { mine: Mine; dropped: number } {
  const s = (v && typeof v === 'object' ? v : {}) as Saved, m = fresh(), entries = (o: unknown) => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o as Record<string, unknown>) : [];
  let dropped = 0;
  const style = STYLE_ORDER.find(id => id === s.style);
  if (style) m.style = style; else if (s.style !== undefined) dropped++;
  for (const [k, c] of entries(s.colors)) { const part = PARTS.find(p => p === k), color = part && colorFor(part, c); if (color) m.colors[part] = color; else dropped++; }
  if (typeof s.budget === 'number' && s.budget >= 1 && s.budget <= 1e6) m.budget = Math.round(s.budget); else if (s.budget !== undefined && s.budget !== null) dropped++;
  for (const [id, e] of entries(s.pieces)) {
    const kind = kindOf(id), own = OWN.indexOf(id);
    if (e === 0 && own >= 0) { m.edits.set(own, null); continue; }
    const [x, y, turn, w, d, h, color, shape] = Array.isArray(e) ? e as unknown[] : [], size = kind && sizes(kind, w, d, h), at = [between(x, 0, apartment.width), between(y, 0, apartment.depth), between(turn, -180, 180)] as const;
    if (!kind || !size || typeof size === 'string' || at.includes(null) || m.ids.length >= MOST + OWN.length || (color !== undefined && color !== null && !tint(color)) || (shape !== undefined && !(PIECES[kind].shape && isShape(shape)))) { dropped++; continue; }
    const p: Placed = { piece: { ...PIECES[kind], name: nameFor(id), ...size, ...(tint(color) && { color: tint(color)!.text }), ...(isShape(shape) && { shape }) }, x: at[0]!, y: at[1]!, turn: at[2]! };
    if (check(apartment, [p]).some(q => q.type === 'outside')) { dropped++; continue; }
    m.edits.set(own >= 0 ? own : m.ids.push(id) - 1, p);
  }
  const there = drawn(m);
  for (const e of Array.isArray(s.picks) ? s.picks as unknown[] : []) { // the first version kept a piece's number
    const [id, f] = Array.isArray(e) ? e as unknown[] : [], i = typeof id === 'number' ? id : m.ids.indexOf(String(id)), found = there[i] ? revive(f) : null;
    if (found) m.picks.set(i, found); else dropped++;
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

// ---- changing it ----
const FAR = 18, STEP = 3; // inches: how far from the spot asked for it looks for one that works (estimate)
const NEARBY = Array.from({ length: (2 * FAR / STEP + 1) ** 2 }, (_, i) => { const n = 2 * FAR / STEP + 1; return [(i % n) * STEP - FAR, Math.floor(i / n) * STEP - FAR] as const; }).filter(([x, y]) => Math.hypot(x, y) <= FAR).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/**
 * Moves, turns, resizes, recolors, adds or takes out pieces, all together or not at all. A piece that doesn't fit where it was asked for goes
 * to the closest spot that works. Throws with the reasons when there's none, and then nothing has changed. Says what it did.
 */
export function arrange(m: Mine, list: unknown): string[] {
  if (!Array.isArray(list) || !list.length || list.length > MOST) throw new Error(`Give a list of 1 to ${MOST} changes`);
  const ids = [...m.ids], base = drawn(m), stands = shown(m), edits = new Map(m.edits), picks = new Map(m.picks), done: string[] = [];
  const jobbed = new Set<number>();
  const jobs = (list as unknown[]).map(v => {
    const c = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, id = typeof c.id === 'string' ? c.id.trim().toLowerCase() : '', add = c.add === undefined ? null : String(c.add).trim().toLowerCase();
    if (add !== null) {
      if (!isKind(add)) throw new Error(`Can't add "${add.slice(0, 30)}". There are only these: ${Object.keys(PIECES).join(', ')}`);
      let n = 1, i = ids.indexOf(add);
      while (i >= 0 && (base[i] || jobbed.has(i)) || (i < 0 && n === 1 && OWN.includes(add))) i = ids.indexOf(`${add} ${++n}`);
      const name = n === 1 ? add : `${add} ${n}`;
      if (i < 0) { i = ids.push(name) - 1; base.push(null); stands.push(null); }
      jobbed.add(i);
      return { c, i, id: name, old: null };
    }
    const i = ids.indexOf(id), old = base[i];
    if (!old) throw new Error(`There's no "${id.slice(0, 30)}" in the room. There is: ${ids.filter((_, k) => base[k]).join(', ')}`);
    if (jobbed.has(i)) throw new Error(`"${id}" is in the list twice`);
    jobbed.add(i);
    return { c, i, id, old };
  });
  const fits = checker(apartment, whole(stands)), still = whole(stands.filter((_, i) => !jobbed.has(i))), placed: Placed[] = [];
  for (const { c, i, id, old } of jobs) {
    if (c.remove === true) { edits.set(i, null); picks.delete(i); done.push(`took out ${id}`); continue; }
    const kind = kindOf(id)!, from = old?.piece ?? { ...PIECES[kind], name: nameFor(id) }, real = picks.get(i), has = (k: string) => c[k] !== undefined && c[k] !== null, resized = has('width') || has('depth') || has('height') || has('shape');
    if (real && (resized || has('color'))) throw new Error(`The ${id} is a real product they picked, so its size, shape and color are fixed. They can tap it and choose As drawn first`);
    const size = sizes(kind, has('width') ? c.width : from.w, has('depth') ? c.depth : from.d, has('height') ? c.height : from.h), color = has('color') ? tint(c.color) : null;
    if (typeof size === 'string') throw new Error(size);
    if (has('color') && !color) throw new Error('Write a color as a name and a hex, like "dark green #2F4A3A"');
    if (has('shape') && !(from.shape && isShape(c.shape))) throw new Error(from.shape ? 'A shape is round, oval or rectangular' : `The ${id} has only one shape`);
    if (color && !paintable(from)) throw new Error(`The ${id} has no color to change`);
    const piece: Piece = { ...from, ...size, ...(color && { color: color.text }), ...(isShape(c.shape) && { shape: c.shape }) }, moved = has('x') || has('y') || has('turn');
    const x = has('x') ? between(c.x, -FAR, apartment.width + FAR) : old?.x ?? null, y = has('y') ? between(c.y, -FAR, apartment.depth + FAR) : old?.y ?? null, turn = has('turn') ? between(c.turn, -360, 360) : old?.turn ?? 0;
    if (x === null || y === null || turn === null) throw new Error(`Give ${id} x from 0 to ${apartment.width}, y from 0 to ${apartment.depth} and turn in degrees`);
    const want: Placed = moved || !old ? { piece, x, y, turn: (turn + 540) % 360 - 180 } : replace(apartment, old, piece);
    let at: Placed | undefined, stand: Placed | undefined, why: string[] = [];
    if (old && !moved && !resized) { at = want; stand = picked(want, real); } else for (const [dx, dy] of NEARBY) {
      const spot = { ...want, x: tenth(want.x + dx), y: tenth(want.y + dy) }, s = picked(spot, real), bad = s.x < room.x || s.y < room.y || s.x > room.x + room.w || s.y > room.y + room.h ? ['Too big for this spot'] : fits([...still, ...placed, s], s, stands[i] ?? undefined);
      if (!bad.length) { at = spot; stand = s; break; }
      if (!why.length) why = bad;
    }
    if (!at || !stand) throw new Error(`The ${id} doesn't fit at x ${want.x}, y ${want.y} or within ${FAR} inches of it: ${why.join('. ')}. Nothing was changed`);
    placed.push(stand); edits.set(i, at);
    const off = Math.round(Math.hypot(at.x - want.x, at.y - want.y));
    done.push(`${old ? '' : 'added '}${id}: x ${at.x}, y ${at.y}, turn ${at.turn}, ${at.piece.w} wide, ${at.piece.d} deep${color ? `, ${color.name}` : ''}${off ? ` (${off} inches from the spot asked for, which didn't work: ${why.join('. ')})` : ''}`);
  }
  if (ids.filter((_, i) => edits.has(i) ? edits.get(i) : FIRST[i]).length > MOST) throw new Error(`The room can hold ${MOST} pieces at most. Nothing was changed`);
  Object.assign(m, { ids, edits, picks });
  return done;
}

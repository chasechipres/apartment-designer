// The changes someone made, each on its own and with a plain name, so one can be taken back while the rest stays.
import { PARTS, nameOf, type Part } from '../scene/colors.ts';
import { STYLES } from '../scene/styles.ts';
import { dollars } from '../shop/budget.ts';
import type { Found } from '../shop/links.ts';
import { seats } from '../plan/settle.ts';
import { called, drawn, fresh, read, settleIn, type Mine } from './mine.ts';

/** What one change did: for each thing it touched, what that was and what it became. Undefined is as the style or the first room has it. */
export interface Change { name: string; did: Record<string, [was: unknown, now: unknown]> }
const MOST = 40, OF = ['place', 'size', 'color', 'form'] as const; // changes kept, an estimate of a long evening
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), big = (s: string) => s[0]!.toUpperCase() + s.slice(1);
type Facts = Map<string, unknown>;
/** Everything about a room as single facts: `wall`, `there lamp 2`, `place sofa`. */
function facts(m: Mine): Facts {
  const f: Facts = new Map<string, unknown>([['style', m.style], ['budget', m.budget], ...PARTS.map(p => [p, m.colors[p]] as [string, unknown])]), all = drawn(m);
  m.ids.forEach((id, i) => {
    const p = all[i];
    f.set(`there ${id}`, Boolean(p));
    if (p) { f.set(`place ${id}`, [p.x, p.y, p.turn]); f.set(`size ${id}`, [p.piece.w, p.piece.d, p.piece.h]); f.set(`color ${id}`, p.piece.color); f.set(`form ${id}`, p.piece.side ?? p.piece.shape); }
    if (m.picks.has(i)) f.set(`pick ${id}`, m.picks.get(i));
  });
  return f;
}
const low = (id: string) => called(id).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()); // but not TV stand or L-shaped sofa
const whole = (f: Facts, id: string) => OF.map(k => f.get(`${k} ${id}`) ?? null);
/** The room that these facts are about. Goes through the same checks as a saved one. */
function room(f: Facts): Mine {
  const ids = [...f.keys()].flatMap(k => k.startsWith('there ') ? [k.slice(6)] : []), get = (k: string) => f.get(k) ?? undefined;
  const first = facts(fresh()), pieces: Record<string, unknown> = {};
  for (const id of ids) {
    const [place, size, color, form] = whole(f, id);
    if (!f.get(`there ${id}`)) { if (first.has(`there ${id}`)) pieces[id] = 0; } else if (!first.has(`there ${id}`) || !same(whole(f, id), whole(first, id))) pieces[id] = [...place as number[], ...size as number[], ...(color || form ? [color] : []), ...(form ? [form] : [])];
  }
  return read({ style: get('style'), colors: Object.fromEntries(PARTS.flatMap(p => get(p) ? [[p, get(p)]] : [])), budget: get('budget'), pieces, picks: ids.flatMap(id => f.get(`there ${id}`) && get(`pick ${id}`) ? [[id, get(`pick ${id}`)]] : []) }).mine;
}

const PAINTED: Record<Part, string> = { wall: 'walls', fabric: 'sofa', wood: 'wood', accent: 'pillows' };
/** What changed between two rooms, as separate changes. `asked` are the pieces someone asked about; others that moved only made room for them. */
export function split(before: Mine, after: Mine, asked?: string[]): Change[] {
  const a = facts(before), b = facts(after), out: Change[] = [], differs = (k: string) => !same(a.get(k), b.get(k)), add = (name: string, ...keys: string[]) => { const c = { name: big(name), did: Object.fromEntries(keys.map(k => [k, [a.get(k), b.get(k)] as [unknown, unknown]])) }; out.push(c); return c; };
  if (differs('style')) add(`${STYLES[after.style].name} style`, 'style', ...PARTS.filter(p => differs(p) && !b.get(p)));
  for (const p of PARTS) if (differs(p) && (b.get(p) || !differs('style'))) add(b.get(p) ? `${nameOf(String(b.get(p)))} ${PAINTED[p]}` : `${PAINTED[p]} as the style has them`, p);
  if (differs('budget')) add(after.budget === null ? 'No budget' : `${dollars(after.budget)} budget`, 'budget');
  const ids = [...new Set([...before.ids, ...after.ids])], is = (f: Facts, id: string) => f.get(`there ${id}`) === true, came = ids.filter(id => !is(a, id) && is(b, id)), went = ids.filter(id => is(a, id) && !is(b, id));
  const there = (c: Change, id: string) => { c.did[`there ${id}`] = [is(a, id) ? whole(a, id) : false, is(b, id) ? whole(b, id) : false]; }, sofa = (m: Mine, id: string) => { const p = drawn(m)[m.ids.indexOf(id)]; return Boolean(p && seats(p)); };
  let main: Change | undefined;
  for (const id of came) {
    const color = b.get(`color ${id}`), c: Change = { name: big(`${color ? `${nameOf(String(color))} ` : ''}${low(id)}`), did: {} }, instead = went.findIndex(w => sofa(before, w) && sofa(after, id));
    there(c, id); if (instead >= 0) there(c, went.splice(instead, 1)[0]!);
    out.push(c); main ??= c;
  }
  for (const id of went) { const c: Change = { name: big(`${low(id)} taken out`), did: {} }; there(c, id); out.push(c); }
  const moved: string[] = [];
  for (const id of ids.filter(id => is(a, id) && is(b, id))) {
    const name = low(id), keys = OF.map(k => `${k} ${id}`).filter(differs), look = keys.filter(k => !k.startsWith('place ')), place = keys.some(k => k.startsWith('place '));
    if (look.length) {
      const [w, d] = b.get(`size ${id}`) as number[], [W, D] = a.get(`size ${id}`) as number[], form = differs(`form ${id}`) ? String(b.get(`form ${id}`)) : '', color = differs(`color ${id}`) && b.get(`color ${id}`) ? nameOf(String(b.get(`color ${id}`))) : '';
      const c = add([differs(`size ${id}`) ? (w! * d! > W! * D! ? 'bigger' : w! * d! < W! * D! ? 'smaller' : '') : '', color, form === 'left' || form === 'right' ? '' : form, name].filter(Boolean).join(' '), ...look, ...(place ? [`place ${id}`] : []));
      if (differs(`size ${id}`)) main ??= c;
    } else if (place && (!asked || asked.includes(id))) { const c = add(`${name} moved`, `place ${id}`); main ??= c; } else if (place) moved.push(id);
    if (differs(`pick ${id}`)) { const f = b.get(`pick ${id}`) as Found | undefined; add(!f ? `${name} as drawn` : f.url === null ? `${name} for ${dollars(f.price!)}` : `picked ${f.name}`, `pick ${id}`); };
  }
  for (const id of moved) if (main) main.did[`place ${id}`] = [a.get(`place ${id}`), b.get(`place ${id}`)]; else add(`${low(id)} moved`, `place ${id}`);
  return out;
}
/** The list with new changes on it. A newer change of the same thing takes over from the older one, so each thing is on the list once. */
export function join(list: Change[], more: Change[]): Change[] {
  const out = list.map(c => ({ ...c, did: { ...c.did } }));
  for (const c of more) {
    const did = { ...c.did }, own = Object.keys(did)[0];
    for (const k of Object.keys(did)) {
      const old = out.find(o => k in o.did);
      if (!old) continue;
      // something that only made room stays with the change that put it there
      if (k.startsWith('place ') && k !== own && Object.keys(old.did)[0] === k) { old.did[k]![1] = did[k]![1]; delete did[k]; continue; }
      did[k] = [old.did[k]![0], did[k]![1]]; delete old.did[k];
    }
    for (const k of Object.keys(did)) if (same(...did[k]!)) delete did[k];
    if (Object.keys(did).length) out.push({ name: c.name, did });
  }
  return out.filter(c => Object.keys(c.did).length).slice(-MOST);
}
/** The changes that can be seen in the room: not those about a piece that's gone. */
export const showing = (m: Mine, list: Change[]) => { const f = facts(m); return list.filter(c => Object.entries(c.did).some(([k, [, now]]) => k.startsWith('there ') ? f.get(k) === Boolean(now) : same(f.get(k), now) && f.get(`there ${/^\S+ (.+)$/.exec(k)?.[1]}`) !== false)); };
/**
 * Takes one change back. What was changed again later stays as it is. If the room no longer fits together, pieces move to make it fit, and
 * `moved` names them. Throws when there's no way, and then nothing has changed.
 */
export function takeBack(m: Mine, list: Change[], one: Change): { mine: Mine; list: Change[]; moved: string[] } {
  const f = facts(m), back: string[] = [];
  for (const [k, [was]] of Object.entries(one.did)) {
    const [, what, id] = /^(\S+) (.+)$/.exec(k) ?? [];
    if (what === 'there') { f.set(k, Boolean(was)); if (was) { OF.forEach((o, i) => f.set(`${o} ${id}`, (was as unknown[])[i])); back.push(id!); } } else { f.set(k, was); if (what === 'place' || what === 'size') back.push(id!); }
  }
  const next = room(f), before = facts(next), moved = settleIn(next, back), after = facts(next);
  // what a change was about may be gone now, and then only what moved with it is left of it
  const rest = list.filter(c => c !== one).map(c => { const id = (k: string) => /^\S+ (.+)$/.exec(k)?.[1], there = Object.entries(c.did).filter(([k]) => k.startsWith('there ') || !id(k) || after.get(`there ${id(k)}`) !== undefined); return there.length === Object.keys(c.did).length ? c : { name: there.length === 1 ? `${called(id(there[0]![0])!)} moved` : `${there.length} pieces moved`, did: Object.fromEntries(there) }; }).filter(c => Object.keys(c.did).length);
  const fit: Change = { name: moved.length === 1 ? `${called(moved[0]!)} moved` : `${moved.length} pieces moved to fit`, did: Object.fromEntries(moved.map(id => [`place ${id}`, [before.get(`place ${id}`), after.get(`place ${id}`)]])) };
  return { mine: next, moved: moved.map(low), list: join(rest, moved.length ? [fit] : []) };
}
/** The changes in a room that came without a list. */
export const listOf = (m: Mine) => split(fresh(), m);
/** Reads a list that was saved. What isn't right is left out. */
export function readList(v: unknown): Change[] {
  return (Array.isArray(v) ? v as unknown[] : []).flatMap(c => { const { name, did } = (c ?? {}) as Partial<Change>; return typeof name === 'string' && did && typeof did === 'object' && Object.values(did).every(d => Array.isArray(d) && d.length === 2) ? [{ name: name.slice(0, 80), did }] : []; }).slice(-MOST);
}

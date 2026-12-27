// What to search for, which answers may be shown, and how a found product is drawn. Everything here is plain data, so tests run it.
import type { Piece, PieceKind, Shape } from '../plan/types.ts';
import { grain, nameOf, tint, type Colors } from '../scene/colors.ts';
import type { StyleId } from '../scene/styles.ts';

export interface Source { url: string; title: string }
export type Shops = 'amazon' | 'any';
/** A product a search found. Null is what its listing didn't say. */
export interface Found { url: string; shop: string; name: string; price: number | null; w: number | null; d: number | null; h: number | null; shape: Shape | null; color: string | null; hex: string | null; material: string | null; /** How it differs from the drawn piece, when it's only the closest thing there was. */ differs?: string }

/** The colors as a shopper would say them. They match the paint in styles.ts. */
const COLORS: Record<StyleId, { word: string; wood: string; fabric: string; fabric2: string; rug: string; metal: string }> = {
  japandi: { word: 'Japandi', wood: 'light oak or ash', fabric: 'oatmeal beige', fabric2: 'taupe', rug: 'cream and oatmeal', metal: 'black' }, midcentury: { word: 'mid-century modern', wood: 'walnut', fabric: 'charcoal gray', fabric2: 'burgundy red', rug: 'cream', metal: 'brass' },
  scandinavian: { word: 'Scandinavian', wood: 'pale birch', fabric: 'light gray', fabric2: 'light blue', rug: 'off-white', metal: 'black' },
};
/** What the drawn piece looks like: its name in a shop, its form, what it's made of, and which color is the main one. */
const LOOKS: Record<PieceKind, { is: string; form: string; of: string; main: 'wood' | 'fabric' | 'fabric2' | 'rug' | 'metal' | null }> = {
  sofa: { is: 'sofa', form: 'straight, two wide seat cushions and two loose back cushions, padded rounded arms, low thin wood base on short legs; not curved, not a sectional, not a sleeper', of: 'woven linen-like fabric', main: 'fabric' },
  armchair: { is: 'armchair', form: 'open wood frame with thin wood arms, one loose seat cushion and one tall back cushion', of: 'fabric cushions on a solid wood frame', main: 'fabric2' },
  coffee: { is: 'coffee table', form: 'top with rounded ends, four round legs and an open shelf below', of: 'wood', main: 'wood' }, tv: { is: 'TV stand', form: 'long and low with vertical slats across the front, on short legs', of: 'wood', main: 'wood' },
  rug: { is: 'area rug', form: 'plain, textured with fine ribs, no pattern', of: 'wool or wool-like pile', main: 'rug' }, lamp: { is: 'floor lamp', form: 'round white paper lantern shade on a thin tripod', of: 'metal legs and a paper shade', main: 'metal' },
  table: { is: 'dining table', form: 'plain round top on four splayed legs', of: 'wood', main: 'wood' }, desk: { is: 'writing desk', form: 'plain top with a slim apron, four round legs, no cabinets', of: 'wood', main: 'wood' },
  bed: { is: 'queen platform bed frame', form: 'low platform with a slatted headboard', of: 'wood', main: 'wood' }, nightstand: { is: 'nightstand', form: 'one drawer at the top, on short legs', of: 'wood', main: 'wood' },
  dresser: { is: 'dresser', form: 'six drawers in two columns, on short legs', of: 'wood', main: 'wood' }, bookcase: { is: 'open bookcase', form: 'tall and narrow with five open shelves', of: 'wood', main: 'wood' },
  sideboard: { is: 'sideboard', form: 'four plain doors, on short legs', of: 'wood', main: 'wood' }, plant: { is: 'artificial rubber plant', form: 'upright with small oval leaves, in a round ceramic pot', of: 'a pale ceramic pot', main: null },
  sectional: { is: 'L-shaped sectional sofa', form: 'L-shaped with one long chaise end, loose seat and back cushions, padded rounded arms, low thin wood base on short legs; not curved, not a sleeper', of: 'woven linen-like fabric', main: 'fabric' },
};
const colorText = (p: Piece, s: StyleId, c: Colors) => { const m = LOOKS[p.kind].main; return m ? p.color ?? (m === 'fabric2' ? c.accent : m === 'fabric' || m === 'wood' ? c[m] : undefined) ?? COLORS[s][m] : ''; };
const colorOf = (p: Piece, s: StyleId, c: Colors) => nameOf(colorText(p, s, c));
const inches = (p: Piece) => p.kind === 'rug' ? `${Math.max(p.w, p.d)} long and ${Math.min(p.w, p.d)} wide` : `${p.w} wide, ${p.d} deep and ${p.h} high`;
/** The words a person would type to find this piece. */
export function words(p: Piece, style: StyleId, colors: Colors = {}): string {
  const tall = ['lamp', 'plant', 'bookcase'].includes(p.kind);
  return [COLORS[style].word, colorOf(p, style, colors).replace(/ (or|and) .*/, ''), p.shape && p.shape !== 'rectangular' ? p.shape : '', LOOKS[p.kind].is, p.kind === 'rug' ? `${Math.round(Math.min(p.w, p.d) / 12)}x${Math.round(Math.max(p.w, p.d) / 12)}` : `${tall ? p.h : p.w} inch`].filter(Boolean).join(' ');
}
/** What a shop would call it, in two or three words. */
const PLAIN: Record<PieceKind, string> = { sofa: 'sofa', sectional: 'sectional sofa', armchair: 'armchair', coffee: 'coffee table', tv: 'TV stand', rug: 'area rug', lamp: 'paper floor lamp', table: 'dining table', desk: 'desk', bed: 'queen bed frame', nightstand: 'nightstand', dresser: 'dresser', bookcase: 'bookcase', sideboard: 'sideboard', plant: 'artificial plant' };
// the words shops use for colors, and what other names for one come down to
const EVERYDAY: [RegExp, string][] = [[/walnut/, 'walnut'], [/oak/, 'oak'], [/birch|ash|maple|pine/, 'light wood'], [/black|ink/, 'black'], [/charcoal|gr[ae]y|slate/, 'gray'], [/white|ivory/, 'white'], [/cream/, 'cream'], [/beige|oat|sand|taupe|linen/, 'beige'], [/navy|blue|teal/, 'blue'], [/green|sage|moss|olive/, 'green'],
  [/rust|terracotta|clay|orange/, 'orange'], [/burgundy|red/, 'red'], [/mustard|yellow|gold|ochre/, 'yellow'], [/pink|rose|blush/, 'pink'], [/purple|plum|violet|lilac/, 'purple'], [/brown|tan|cognac|camel|chocolate/, 'brown']];
/** The everyday word for a color, by its name, or by its hex when the name says nothing. */
export function everyday(color: string): string {
  const { name, hex } = tint(color) ?? { name: color, hex: '' }, said = EVERYDAY.find(([is]) => is.test(name))?.[1];
  if (said || !hex) return said ?? '';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number], top = Math.max(r, g, b), span = top - Math.min(r, g, b), light = top - span / 2;
  if (span < .1) return light > .85 ? 'white' : light < .2 ? 'black' : 'gray';
  const hue = ((top === r ? (g - b) / span : top === g ? 2 + (b - r) / span : 4 + (r - g) / span) * 60 + 360) % 360;
  return light > .75 && hue > 20 && hue < 70 ? 'beige' : hue < 15 || hue > 340 ? (light > .65 ? 'pink' : 'red') : hue < 45 ? (light < .4 ? 'brown' : 'orange') : hue < 70 ? 'yellow' : hue < 170 ? 'green' : hue < 255 ? 'blue' : hue < 300 ? 'purple' : 'pink';
}
/** A short search in everyday words, like `beige sectional sofa`: no style, no sizes, so it's likely to find something. */
export function plainWords(p: Piece, style: StyleId, colors: Colors = {}): string {
  const color = p.kind === 'lamp' ? '' : LOOKS[p.kind].main === 'rug' && !p.color ? 'cream' : everyday(LOOKS[p.kind].main ? colorText(p, style, colors) : '');
  return [color, p.shape && p.shape !== 'rectangular' ? p.shape : '', PLAIN[p.kind]].filter(Boolean).join(' ');
}
/** A shop's own search, for when Claude isn't here to look or finds nothing. The page can't see what it finds. */
export const shopSearch = (p: Piece, style: StyleId, shops: Shops, colors: Colors = {}) => shops === 'amazon' ? `https://www.amazon.com/s?${new URLSearchParams({ k: plainWords(p, style, colors) })}` : `https://www.google.com/search?${new URLSearchParams({ udm: '28', q: plainWords(p, style, colors) })}`; // 28 is its shopping tab

/** What Claude is asked to find. `closest` is the second try, after nothing matched: simpler words, and near things count if they say how they differ. */
export function question(p: Piece, style: StyleId, shops: Shops, colors: Colors = {}, most: number | null = null, closest = false): string {
  const l = LOOKS[p.kind];
  const plain = plainWords(p, style, colors), noun = PLAIN[p.kind];
  return `Find real products to buy that ${closest ? 'come closest to' : 'look like'} one piece of furniture in a 3D room.${closest ? ' A strict search found no match, so look wider now.' : ''}

The piece: ${l.is}, ${COLORS[style].word} style.
Form: ${p.shape && p.kind !== 'sofa' ? `${p.shape}, ` : ''}${l.form}${p.side ? `, the long end on the ${p.side} as you face it` : ''}.
Main color: ${colorOf(p, style, colors) || 'green leaves'}.
Made of: ${l.of}.
Size in inches: ${inches(p)}.${most === null ? '' : `\nBudget for it: about $${most}. Prefer products at or under that, and put them first. Never show a loose match just because it's cheap.`}

Search the web, up to five times with different words, ${closest ? `with short everyday ones: "${plain}", then "${noun}" alone, then other everyday words for it` : `starting from "${words(p, style, colors)}". If that finds little, use simpler words, like "${plain}"`}. ${shops === 'amazon' ? 'Only Amazon in the US: put amazon.com in every search. A product page there has /dp/ in its address.' : 'Any US shop except IKEA.'} Use only pages of one product, never a list of results or an article.

${closest ? 'Give the three to six closest real products, even when the color, material, form or size is different. It has to be the same kind of thing: a sofa for a sofa, never a cover, a part or a toy. Say in differs what is different.' : `Judge every product against the piece, by what its search result says. A different kind of thing, a different form (a curved sofa isn't a straight one), a clearly different color or a width more than a fifth off isn't a match. Two good matches are better than five loose ones. If there are fewer than two matches, add up to four of the closest real products of the same kind, and say in differs what is different.`}

Answer with one JSON object and nothing before it:
{"products":[{"url":"","name":"","price":0,"width":0,"depth":0,"height":0,"shape":"","color":"","hex":"","material":"","kind_matches":"","form_matches":"","color_matches":"","material_matches":"","differs":""}],"left_out":0}
- url: exactly as the search returned it. name: at most six plain words.
- price in US dollars, and width, depth and height in inches (convert other units; a rug's length is its width here): only if the search result for that same page says so. Otherwise null. Never estimate them, and never take them from another page or from the size above.
- shape: round, oval, rectangular, or null. color and material: the listing's own words, or null. hex: your closest match for that color, or null.
- differs: empty for a match. Otherwise at most eight plain words on how it differs from the piece, like "gray, and 10 inches wider", from what its search result says.
- kind_matches, form_matches, color_matches, material_matches: yes, no or unknown.
- best match first, at most six. left_out: how many products you looked at and left out.
After the JSON, write one short sentence about each product and cite its page.`;
}

/** Shops whose terms forbid links to a product. IKEA's US terms do, read December 2026. */
const LEFT_OUT = ['ikea.com'];
const at = (host: string, site: string) => host === site || host.endsWith(`.${site}`);
const KNOWN = [['wayfair.com', 'Wayfair', /\/pdp\//], ['target.com', 'Target', /\/p\/.*\/A-\d+/], ['walmart.com', 'Walmart', /\/ip\//], ['overstock.com', 'Overstock', /\/product\.html$/], ['westelm.com', 'West Elm', /\/products\//], ['article.com', 'Article', /\/product\//], ['etsy.com', 'Etsy', /\/listing\/\d+/],
  ['homedepot.com', 'Home Depot', /\/p\//], ['crateandbarrel.com', 'Crate & Barrel', /\/s\d+/], ['cb2.com', 'CB2', /\/s\d+/]] as const;
/** Which product a link opens, or null when it isn't one shop's page for one product. */
function product(address: string): { id: string; shop: string; url: string } | null {
  let url: URL;
  try { url = new URL(address); } catch { return null; }
  const host = url.hostname.toLowerCase(), path = url.pathname;
  if (url.protocol !== 'https:' || url.username || url.port || LEFT_OUT.some(s => at(host, s))) return null;
  if (at(host, 'amazon.com')) { const m = /\/(?:dp|gp\/product|clp)\/([A-Z0-9]{10})(?:\/|$)/.exec(path); return m ? { id: `amazon ${m[1]}`, shop: 'Amazon', url: `https://${host}${path}` } : null; }
  const known = KNOWN.find(([site]) => at(host, site));
  return known?.[2].test(path) ? { id: `${known[1]} ${path}`, shop: known[1], url: `https://${host}${path}` } : null;
}
/** The first whole JSON object in a text. */
function firstObject(text: string): unknown {
  const start = text.indexOf('{');
  let depth = 0, quoted = false;
  for (let i = start; i >= 0 && i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) { try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; } }
  }
  return null;
}
const words6 = (v: unknown, most: number) => typeof v === 'string' && v.trim() && !/^(null|unknown|n\/a)$/i.test(v.trim()) ? v.trim().slice(0, most) : null;
const number = (v: unknown, low: number, high: number) => { const n = typeof v === 'string' ? Number(v.replace(/[$,\s]|in$/g, '')) : v; return typeof n === 'number' && n >= low && n <= high ? n : null; };
const LONG_FIRST: PieceKind[] = ['rug', 'coffee', 'tv', 'sofa', 'desk', 'dresser', 'sideboard', 'table'];

/**
 * The products worth showing out of Claude's answer, best first, and how many were dropped. A product has to be on a page that the search
 * itself returned, on the shop's own address. A match is close to the piece in form, color, material and width. `near` are the closest others of
 * the same kind, each with how it differs, for when there's no match.
 */
export function matches(text: string, sources: Source[], piece: Piece, shops: Shops): { found: Found[]; near: Found[]; dropped: number } {
  const real = new Map(sources.flatMap(s => { const p = product(s.url); return p ? [[p.id, p] as const] : []; })), out = new Map<string, Found>(), answer = firstObject(text) as { products?: unknown; left_out?: unknown } | null;
  let dropped = Math.round(number(answer?.left_out, 0, 99) ?? 0);
  for (const v of Array.isArray(answer?.products) ? answer.products as Record<string, unknown>[] : []) {
    const said = product(String(v?.url)), p = said && real.get(said.id);
    if (!p || out.has(p.id)) continue;
    const no = (k: string) => String(v[k]).toLowerCase() === 'no', shape = (['round', 'oval', 'rectangular'] as const).find(s => s === v.shape) ?? null, color = words6(v.color, 40);
    let w = number(v.width, piece.w * .4, piece.w * 2.5), d = number(v.depth, piece.d * .4, piece.d * 2.5);
    if (w !== null && d !== null && d > w && LONG_FIRST.includes(piece.kind)) [w, d] = [d, w];
    const off = w === null || ['lamp', 'plant'].includes(piece.kind) ? 0 : Math.round(w - piece.w), wide = Math.abs(off / piece.w) > .25, form = no('form_matches'), tone = no('color_matches') && piece.kind !== 'plant';
    if ((shops === 'amazon' && p.shop !== 'Amazon') || no('kind_matches')) { dropped++; continue; }
    // what the page can tell by itself, for an answer that doesn't say
    const told = words6(v.differs, 70), differs = told ?? [form ? 'a different form' : '', tone ? (color ? `${color.toLowerCase()} color` : 'a different color') : '', wide ? `${Math.abs(off)} inches ${off > 0 ? 'wider' : 'narrower'}` : ''].filter(Boolean).join(', ');
    out.set(p.id, { url: p.url, shop: p.shop, name: words6(v.name, 60) ?? `A ${LOOKS[piece.kind].is} at ${p.shop}`, price: number(v.price, 1, 50000), w, d, h: piece.kind === 'rug' ? null : number(v.height, piece.h * .3, piece.h * 2.5), shape,
      color, hex: color && typeof v.hex === 'string' && /^#[0-9a-f]{6}$/i.test(v.hex) ? v.hex : null, material: words6(v.material, 40), ...((form || tone || wide || told) && { differs: differs || 'not a close match' }) });
  }
  const all = [...out.values()], found = all.filter(f => !f.differs).slice(0, 6), near = all.filter(f => f.differs).slice(0, 6);
  return { found, near, dropped: dropped + (found.length ? near.length : 0) };
}

/** A product that was kept from an earlier visit, or null when it isn't one that could have been shown. */
export function revive(v: unknown): Found | null {
  const f = v as Partial<Found> | null, p = product(String(f?.url)), size = (n: unknown) => number(n, 1, 400), text = (t: unknown) => words6(t, 60);
  return p && f ? { url: p.url, shop: p.shop, name: text(f.name) ?? p.shop, price: number(f.price, 1, 50000), w: size(f.w), d: size(f.d), h: size(f.h), shape: f.shape === 'round' || f.shape === 'oval' || f.shape === 'rectangular' ? f.shape : null, color: text(f.color), hex: typeof f.hex === 'string' && /^#[0-9a-f]{6}$/i.test(f.hex) ? f.hex : null, material: text(f.material), ...(words6(f.differs, 70) && { differs: words6(f.differs, 70)! }) } : null;
}

/** The piece at the found product's size, as far as its listing says. */
export const sized = ({ color: _, ...p }: Piece, f: Found): Piece => ({ ...p, w: f.w ?? p.w, d: f.d ?? p.d, h: f.h ?? p.h, ...(p.shape ? { shape: f.shape ?? p.shape } : {}) });
/** Which sizes the listing left out. */
export const unsaid = (p: Piece, f: Found) => (['w', 'd', ...(p.kind === 'rug' ? [] : ['h'])] as ('w' | 'd' | 'h')[]).filter(k => f[k] === null);
/** Paint for the part of the piece that has the main color. Wood keeps a grain. */
export function coat(p: Piece, f: Pick<Found, 'hex' | 'material'>): Record<string, string | [string, string]> {
  const main = LOOKS[p.kind].main;
  if (!main || !f.hex) return {};
  return { [main]: main === 'wood' && !/fabric|linen|velvet|boucl|leather|metal|glass|marble|stone|lacquer|painted/i.test(f.material ?? '') ? grain(f.hex) : f.hex };
}
/** Whether a piece has one main color to change. */
export const paintable = (p: Piece) => LOOKS[p.kind].main !== null;
/** Paint for a piece with a color of its own. */
export const ownCoat = (p: Piece) => { const t = tint(p.color); return t ? coat(p, { hex: t.hex, material: null }) : {}; };

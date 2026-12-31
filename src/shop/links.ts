// What to search for, what someone may type about the thing they found, and how a picked one is drawn. Everything here is plain data, so tests run it.
import type { Piece, PieceKind, Shape } from '../plan/types.ts';
import { grain, tint, type Colors } from '../scene/colors.ts';
import type { StyleId } from '../scene/styles.ts';

/** A product in a piece's place. One that someone typed in has its price and size, and no page. Older picks came from a search, have a page, and null for what the listing didn't say. */
export interface Found { url: string | null; shop: string; name: string; price: number | null; w: number | null; d: number | null; h: number | null; shape: Shape | null; color: string | null; hex: string | null; material: string | null; differs?: string }

/** Which color is a piece's main one. */
const MAIN: Record<PieceKind, 'wood' | 'fabric' | 'fabric2' | 'rug' | 'metal' | null> = { sofa: 'fabric', sectional: 'fabric', armchair: 'fabric2', coffee: 'wood', tv: 'wood', rug: 'rug', lamp: 'metal', table: 'wood', desk: 'wood', bed: 'wood', nightstand: 'wood', dresser: 'wood', bookcase: 'wood', sideboard: 'wood', plant: null };
/**
 * What to type in a shop for each piece in each style, written by hand to match how the piece is drawn. The first part is its usual color,
 * and another color takes its place. FORM is where a round top or the long end of a sofa goes, and SIZE is the piece's real size.
 */
const SEARCH: Record<PieceKind, Record<StyleId, [color: string, rest: string]>> = {
  sofa: { japandi: ['oatmeal', 'linen 3 seater sofa light wood legs SIZE'], midcentury: ['charcoal gray', 'mid century modern 3 seater sofa walnut legs SIZE'], scandinavian: ['light gray', 'Scandinavian fabric 3 seater sofa wood legs SIZE'] },
  sectional: { japandi: ['oatmeal', 'linen L shaped sectional sofa FORM light wood legs SIZE'], midcentury: ['charcoal gray', 'mid century modern L shaped sectional sofa FORM SIZE'], scandinavian: ['light gray', 'Scandinavian L shaped sectional sofa FORM SIZE'] },
  armchair: { japandi: ['taupe', 'linen accent chair light wood frame open arms'], midcentury: ['burgundy', 'mid century modern accent chair walnut wood frame'], scandinavian: ['light blue', 'Scandinavian accent chair light wood frame open arms'] },
  coffee: { japandi: ['light oak', 'FORM Japandi coffee table with shelf SIZE'], midcentury: ['walnut', 'FORM mid century modern coffee table with shelf SIZE'], scandinavian: ['birch', 'FORM Scandinavian coffee table with shelf SIZE'] },
  tv: { japandi: ['light oak', 'slatted Japandi TV stand SIZE'], midcentury: ['walnut', 'slatted mid century modern TV stand SIZE'], scandinavian: ['light wood', 'slatted Scandinavian TV stand SIZE'] },
  rug: { japandi: ['cream', 'textured ribbed wool FORM area rug SIZE'], midcentury: ['cream', 'plain wool low pile FORM area rug SIZE'], scandinavian: ['off white', 'textured solid wool FORM area rug SIZE'] },
  lamp: { japandi: ['black', 'tripod floor lamp rice paper lantern shade SIZE'], midcentury: ['brass', 'tripod floor lamp white globe lantern shade SIZE'], scandinavian: ['black', 'tripod floor lamp white paper shade SIZE'] },
  table: { japandi: ['light oak', 'FORM solid wood Japandi dining table SIZE'], midcentury: ['walnut', 'FORM mid century modern dining table SIZE'], scandinavian: ['light wood', 'FORM Scandinavian dining table SIZE'] },
  desk: { japandi: ['light oak', 'minimalist solid wood writing desk SIZE'], midcentury: ['walnut', 'mid century modern writing desk SIZE'], scandinavian: ['birch', 'Scandinavian writing desk wood legs SIZE'] },
  bed: { japandi: ['light oak', 'queen platform bed frame slatted headboard Japandi'], midcentury: ['walnut', 'queen platform bed frame slatted headboard mid century modern'], scandinavian: ['light wood', 'queen platform bed frame slatted headboard Scandinavian'] },
  nightstand: { japandi: ['light oak', 'Japandi nightstand 1 drawer with shelf'], midcentury: ['walnut', 'mid century modern nightstand 1 drawer with shelf'], scandinavian: ['light wood', 'Scandinavian nightstand 1 drawer with shelf'] },
  dresser: { japandi: ['light oak', 'Japandi 6 drawer dresser SIZE'], midcentury: ['walnut', 'mid century modern 6 drawer dresser SIZE'], scandinavian: ['light wood', 'Scandinavian 6 drawer dresser SIZE'] },
  bookcase: { japandi: ['light oak', 'solid wood 5 tier open bookcase SIZE'], midcentury: ['walnut', 'mid century modern 5 tier open bookcase SIZE'], scandinavian: ['birch', 'Scandinavian 5 tier open bookcase SIZE'] },
  sideboard: { japandi: ['light oak', 'Japandi 4 door sideboard SIZE'], midcentury: ['walnut', 'mid century modern 4 door sideboard SIZE'], scandinavian: ['light wood', 'Scandinavian 4 door sideboard SIZE'] },
  plant: { japandi: ['', 'artificial rubber plant beige ceramic pot SIZE'], midcentury: ['', 'artificial rubber plant mustard ceramic pot SIZE'], scandinavian: ['', 'artificial rubber plant white ceramic pot SIZE'] },
};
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
/** What to type in a shop to find this piece: its color, what it is, how it looks and its size. */
export function words(p: Piece, style: StyleId, colors: Colors = {}): string {
  const main = MAIN[p.kind], [usual, rest] = SEARCH[p.kind][style], own = p.color ?? (main === 'fabric2' ? colors.accent : main === 'fabric' || main === 'wood' ? colors[main] : undefined);
  const color = !main || !own ? usual : tint(own) ? everyday(own) : own, feet = (n: number) => Math.round(n / 12), [short, long] = [Math.min(p.w, p.d), Math.max(p.w, p.d)];
  const size = p.kind === 'rug' ? (p.shape === 'round' ? `${feet(long)} ft` : `${feet(short)}x${feet(long)}`) : ['lamp', 'plant', 'bookcase'].includes(p.kind) ? `${Math.round(p.h)} inch tall` : `${Math.round(p.w)} inch`;
  const form = p.side ? `${p.side} chaise` : p.shape && !(p.kind === 'rug' && p.shape === 'rectangular') ? p.shape : '';
  return `${color} ${rest.replace('FORM', form).replace('SIZE', size)}`.replace(/ +/g, ' ').trim();
}
const LEAST = .4; // of what the budget leaves for a piece. Below that, a shop mostly shows covers and parts (estimate)
/** The prices a search asks for, in whole dollars. Null without a budget, or when nothing is left of it. */
export const range = (most: number | null): [low: number, high: number] | null => most === null || most < 1 ? null : [Math.floor(most * LEAST), Math.ceil(most)];
/** Amazon's own search in its Home & Kitchen department, which it calls `garden`, at these prices. `p_36` is the price in cents. Both from guides read December 2026, since Amazon doesn't publish them. */
export function amazon(what: string, most: number | null): string {
  const r = range(most);
  return `https://www.amazon.com/s?${new URLSearchParams({ k: what, i: 'garden', ...(r && { rh: `p_36:${r[0] * 100}-${r[1] * 100}` }) })}`;
}
/** Wayfair's own search. It has no published way to put a price in the link. */
export const wayfair = (what: string) => `https://www.wayfair.com/keyword.php?${new URLSearchParams({ keyword: what })}`;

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
const words6 = (v: unknown, most: number) => typeof v === 'string' && v.trim() && !/^(null|unknown|n\/a)$/i.test(v.trim()) ? v.trim().slice(0, most) : null;
const number = (v: unknown, low: number, high: number) => { const n = typeof v === 'string' ? Number(v.replace(/[$,\s]|(?:in|inches|"|″|”)$/g, '')) : v; return typeof n === 'number' && n >= low && n <= high ? n : null; };
const LONG_FIRST: PieceKind[] = ['rug', 'coffee', 'tv', 'sofa', 'desk', 'dresser', 'sideboard', 'table'];

/** What someone typed about the thing they found, or what to fix, in plain words. All of it has to be there. */
export function typed(p: Piece, said: { price: string; w: string; d: string; h: string }): Found | { wrong: 'price' | 'w' | 'd' | 'h'; say: string } {
  const price = number(said.price, 1, 50000), out = { w: 0, d: 0, h: p.h };
  if (price === null) return { wrong: 'price', say: 'Type the price, like 499.' };
  for (const [k, name] of [['w', 'width'], ['d', 'depth'], ['h', 'height']] as const) {
    if (k === 'h' && p.kind === 'rug') continue;
    const low = Math.ceil(p[k] * .3), high = Math.floor(p[k] * 2.5), n = number(said[k], low, high); // a wide range, only there to catch feet, centimeters and slips (estimate)
    if (n === null) return { wrong: k, say: `Type the ${name} in inches, from ${low} to ${high}.` };
    out[k] = n;
  }
  if (out.d > out.w && LONG_FIRST.includes(p.kind)) [out.w, out.d] = [out.d, out.w];
  return mine({ price, ...out, h: p.kind === 'rug' ? null : out.h });
}
const mine = (f: Pick<Found, 'price' | 'w' | 'd' | 'h'>): Found => ({ url: null, shop: '', name: '', ...f, shape: null, color: null, hex: null, material: null });

/** A pick that was kept from an earlier visit, or null when it's neither a shop's own product page nor a typed price and size. */
export function revive(v: unknown): Found | null {
  const f = v as Partial<Found> | null, p = product(String(f?.url)), size = (n: unknown) => number(n, 1, 400), text = (t: unknown) => words6(t, 60);
  if (f?.url === null) { const own = mine({ price: number(f.price, 1, 50000), w: size(f.w), d: size(f.d), h: size(f.h) }); return own.price && own.w && own.d ? own : null; }
  return p && f ? { url: p.url, shop: p.shop, name: text(f.name) ?? p.shop, price: number(f.price, 1, 50000), w: size(f.w), d: size(f.d), h: size(f.h), shape: f.shape === 'round' || f.shape === 'oval' || f.shape === 'rectangular' ? f.shape : null, color: text(f.color), hex: typeof f.hex === 'string' && /^#[0-9a-f]{6}$/i.test(f.hex) ? f.hex : null, material: text(f.material), ...(words6(f.differs, 70) && { differs: words6(f.differs, 70)! }) } : null;
}

/** The piece at the found product's size, as far as its listing says. One that was typed in keeps the piece's color. */
export const sized = ({ color, ...p }: Piece, f: Found): Piece => ({ ...p, ...(color && f.url === null && { color }), w: f.w ?? p.w, d: f.d ?? p.d, h: f.h ?? p.h, ...(p.shape ? { shape: f.shape ?? p.shape } : {}) });
/** Which sizes the listing left out. */
export const unsaid = (p: Piece, f: Found) => (['w', 'd', ...(p.kind === 'rug' ? [] : ['h'])] as ('w' | 'd' | 'h')[]).filter(k => f[k] === null);
/** Paint for the part of the piece that has the main color. Wood keeps a grain. */
export function coat(p: Piece, f: Pick<Found, 'hex' | 'material'>): Record<string, string | [string, string]> {
  const main = MAIN[p.kind];
  if (!main || !f.hex) return {};
  return { [main]: main === 'wood' && !/fabric|linen|velvet|boucl|leather|metal|glass|marble|stone|lacquer|painted/i.test(f.material ?? '') ? grain(f.hex) : f.hex };
}
/** Whether a piece has one main color to change. */
export const paintable = (p: Piece) => MAIN[p.kind] !== null;
/** Paint for a piece with a color of its own. */
export const ownCoat = (p: Piece) => { const t = tint(p.color); return t ? coat(p, { hex: t.hex, material: null }) : {}; };

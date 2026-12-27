// What to search for, and which links may be shown. A link is only ever one that a search returned, or a plain search at the shop.
import type { Piece, PieceKind } from '../plan/types.ts';
import type { StyleId } from '../scene/styles.ts';

export interface Source { url: string; title: string }
export interface Find { url: string; title: string; shop: string }
export type Filter = 'amazon' | 'any';

const STYLE_WORDS: Record<StyleId, { word: string; wood: string; cloth: string }> = {
  japandi: { word: 'Japandi', wood: 'light oak', cloth: 'beige linen' }, midcentury: { word: 'mid-century modern', wood: 'walnut', cloth: 'charcoal' }, scandinavian: { word: 'Scandinavian', wood: 'birch', cloth: 'light gray' },
};
const THING: Record<PieceKind, [made: 'wood' | 'cloth' | 'none', what: string]> = {
  sofa: ['cloth', '3 seat sofa with wood base'], armchair: ['wood', 'frame armchair'], coffee: ['wood', 'oval coffee table with shelf'], tv: ['wood', 'slatted TV stand'], rug: ['cloth', 'wool area rug'], lamp: ['none', 'tripod floor lamp paper globe'],
  table: ['wood', 'round dining table'], desk: ['wood', 'writing desk'], bed: ['wood', 'slatted queen bed frame with headboard'], nightstand: ['wood', 'nightstand with drawer'], dresser: ['wood', '6 drawer dresser'], bookcase: ['wood', '5 shelf bookcase'],
  sideboard: ['wood', 'sideboard'], plant: ['none', 'artificial rubber plant in ceramic pot'],
};
/** The words a person would type to find this piece. */
export function words(piece: Piece, style: StyleId): string {
  const s = STYLE_WORDS[style], [made, what] = THING[piece.kind], tall = piece.kind === 'lamp' || piece.kind === 'plant' || piece.kind === 'bookcase';
  return [s.word, made === 'none' ? '' : s[made], what, piece.kind === 'rug' ? `${Math.round(piece.w / 12)}x${Math.round(piece.d / 12)}` : `${tall ? piece.h : piece.w} inch`].filter(Boolean).join(' ');
}
export const amazonSearch = (piece: Piece, style: StyleId) => `https://www.amazon.com/s?${new URLSearchParams({ k: words(piece, style) })}`;

/** Shops whose terms forbid links to a product. IKEA's US terms do, read December 2026. */
const LEFT_OUT = ['ikea.com'];
const at = (host: string, site: string) => host === site || host.endsWith(`.${site}`);
/** Which product a link opens, or null when it isn't one shop's page for one product. */
function product(url: URL): { id: string; shop: string; link: string } | null {
  const host = url.hostname.toLowerCase(), path = url.pathname;
  if (url.protocol !== 'https:' || url.username || url.port) return null;
  if (at(host, 'amazon.com')) { const m = /\/(?:dp|gp\/product|clp)\/([A-Z0-9]{10})(?:\/|$)/.exec(path); return m ? { id: `amazon ${m[1]}`, shop: 'Amazon', link: `https://${host}${path}` } : null; }
  if (LEFT_OUT.some(s => at(host, s))) return null;
  const known = ([['wayfair.com', 'Wayfair', /\/pdp\//], ['target.com', 'Target', /\/p\/.*\/A-\d+/], ['walmart.com', 'Walmart', /\/ip\//], ['overstock.com', 'Overstock', /\/product\.html$/], ['westelm.com', 'West Elm', /\/products\//], ['article.com', 'Article', /\/product\//], ['etsy.com', 'Etsy', /\/listing\/\d+/], ['homedepot.com', 'Home Depot', /\/p\//], ['crateandbarrel.com', 'Crate & Barrel', /\/s\d+/], ['cb2.com', 'CB2', /\/s\d+/]] as const).find(([site]) => at(host, site));
  return known && known[2].test(path) ? { id: `${known[1]} ${path}`, shop: known[1], link: `https://${host}${path}` } : null;
}
/** The products in what a search returned, each once, without the tracking on the end of the link. */
export function finds(sources: Source[], filter: Filter, most = 5): Find[] {
  const out = new Map<string, Find>();
  for (const s of sources) {
    let p: ReturnType<typeof product> = null;
    try { p = product(new URL(s.url)); } catch { /* not an address */ }
    if (!p || (filter === 'amazon' && p.shop !== 'Amazon')) continue;
    const title = s.title.replace(/^\s*Amazon\.com\s*:?\s*/i, '').replace(/\s*:\s*Home & Kitchen\s*$/i, '').trim(), named = /\s/.test(title) && !/^www\./.test(title) ? title : '', old = out.get(p.id);
    if (!old) out.set(p.id, { url: p.link, title: named, shop: p.shop }); else if (named && (!old.title || named.length < old.title.length)) old.title = named;
  }
  return [...out.values()].sort((a, b) => +!a.title - +!b.title).slice(0, most).map(f => ({ ...f, title: f.title || `A product at ${f.shop}` }));
}
export function question(piece: Piece, style: StyleId, filter: Filter): string {
  const size = piece.kind === 'rug' ? `about ${piece.w} by ${piece.d} inches` : `at most ${piece.w + 2} wide, ${piece.d + 2} deep and ${piece.h + 4} high, in inches`;
  return `Search the web for real products to buy: ${words(piece, style)}. ${filter === 'amazon' ? 'Only Amazon in the US: search with "amazon.com" in the words, and cite only pages of one product, whose address has /dp/ in it.' : 'Any US shop except IKEA: cite only pages of one product, not lists or articles.'} It has to fit a spot: ${size}. Search up to three times with different words. Then name the best three to five in one short line each, citing each product's page. If you find none, say so. Never write an address that a search didn't return.`;
}

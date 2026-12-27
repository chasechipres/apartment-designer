import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES } from '../src/plan/pieces.ts';
import { corner, cornerLayout } from '../src/plan/examples.ts';
import { CHOICES, PARTS, paints } from '../src/scene/colors.ts';
import { parseBudget, share, sum } from '../src/shop/budget.ts';
import { replace, troubles } from '../src/shop/fit.ts';
import { coat, matches, plainWords, question, revive, shopSearch, sized, unsaid, words, type Found } from '../src/shop/links.ts';

const A = 'https://www.amazon.com/a-sofa/dp/B0AAAAAAA1', B = 'https://www.amazon.com/b-sofa/dp/B0AAAAAAA2', W = 'https://www.wayfair.com/home/pdp/a-sofa-abc123.html';
const sources = [A, B, W, 'https://www.amazon.com/s?k=sofa'].map(url => ({ url, title: 'A sofa' }));
const good = { url: A, name: 'Straight beige sofa', price: 499.99, width: 86, depth: 35, height: 32, shape: null, color: 'beige', hex: '#D9CDB8', material: 'linen', form_matches: 'yes', color_matches: 'yes', material_matches: 'yes' };
const answer = (...products: object[]) => `Here it is: ${JSON.stringify({ products, left_out: 3 })}\nA good one with a {brace}.`;
const found = (over: Partial<Found> = {}): Found => ({ url: A, shop: 'Amazon', name: 'A', price: null, w: null, d: null, h: null, shape: null, color: null, hex: null, material: null, ...over });

test('a match has to be on a page the search returned', () => {
  const m = matches(answer(good, { ...good, url: 'https://www.amazon.com/made-up/dp/B0AAAAAAA9' }, { ...good, url: 'https://amazon.com.example.org/dp/B0AAAAAAA1' }, { ...good, url: 'javascript:alert(1)' }, { ...good, url: 'https://www.amazon.com/s?k=sofa' }), sources, PIECES.sofa, 'any');
  assert.deepEqual(m.found.map(f => f.url), [A]);
  assert.equal(m.found[0]!.price, 499.99);
  assert.equal(m.dropped, 3);
});
test('things that look different are no match: form, color, or a width far off', () => {
  const m = matches(answer({ ...good, form_matches: 'no' }, { ...good, url: B, width: 120 }, { ...good, url: W, color_matches: 'no' }), sources, PIECES.sofa, 'any');
  assert.equal(m.found.length, 0);
  assert.deepEqual(m.near.map(f => f.differs), ['a different form', '32 inches wider', 'beige color']);
  assert.equal(matches(answer(good, { ...good, url: B, color_matches: 'no', differs: 'dark gray' }), sources, PIECES.sofa, 'any').dropped, 4, 'with a match, the rest stays out');
});
test('the closest products are real pages of the same kind of thing, and say how they differ', () => {
  const m = matches(answer({ ...good, color_matches: 'no', differs: 'gray, and 10 inches wider' }, { ...good, url: B, kind_matches: 'no', differs: 'a sofa cover' }, { ...good, url: 'https://www.amazon.com/made-up/dp/B0AAAAAAA9', differs: 'gray' }), sources, PIECES.sofa, 'amazon');
  assert.deepEqual(m.near.map(f => [f.url, f.differs]), [[A, 'gray, and 10 inches wider']]);
  assert.equal(revive(m.near[0])!.differs, 'gray, and 10 inches wider');
});
test('Amazon only leaves other shops out, and any shop still leaves IKEA out', () => {
  const ikea = 'https://www.ikea.com/us/en/p/soderhamn-sofa-s1/';
  assert.deepEqual(matches(answer({ ...good, url: W }), sources, PIECES.sofa, 'amazon').found, []);
  assert.deepEqual(matches(answer({ ...good, url: W }), sources, PIECES.sofa, 'any').found.map(f => f.shop), ['Wayfair']);
  assert.deepEqual(matches(answer({ ...good, url: ikea }), [{ url: ikea, title: '' }], PIECES.sofa, 'any').found, []);
});
test('what a listing leaves out stays unknown, and nonsense counts as left out', () => {
  const [f] = matches(answer({ ...good, price: null, width: '88 in', depth: 0, height: 'tall', hex: 'red' }), sources, PIECES.sofa, 'amazon').found;
  assert.deepEqual([f!.price, f!.w, f!.d, f!.h, f!.hex], [null, 88, null, null, null]);
  assert.deepEqual(unsaid(PIECES.sofa, f!), ['d', 'h']);
  assert.deepEqual(matches('Sorry, nothing.', sources, PIECES.sofa, 'amazon'), { found: [], near: [], dropped: 0 });
});
test('a product is drawn at its listed size and color', () => {
  assert.deepEqual((({ w, d, h }) => [w, d, h])(sized(PIECES.sofa, found({ w: 80, h: 30 }))), [80, 37, 30]);
  assert.equal(sized(PIECES.coffee, found({ shape: 'round' })).shape, 'round');
  assert.deepEqual(coat(PIECES.sofa, found({ hex: '#336699' })), { fabric: '#336699' });
  assert.equal(typeof coat(PIECES.bed, found({ hex: '#336699', material: 'velvet' })).wood, 'string');
  assert.equal(Array.isArray(coat(PIECES.bed, found({ hex: '#996633', material: 'oak' })).wood), true);
});
test('the search describes the drawn piece, and the plain search is a search', () => {
  assert.equal(words(PIECES.sofa, 'japandi'), 'Japandi oatmeal beige sofa 88 inch');
  assert.equal(words(PIECES.coffee, 'midcentury'), 'mid-century modern walnut oval coffee table 44 inch');
  const q = question(PIECES.sofa, 'japandi', 'amazon');
  assert.match(q, /not curved/); assert.match(q, /88 wide, 37 deep and 33 high/); assert.match(q, /\/dp\//);
  assert.equal(shopSearch(PIECES.sofa, 'japandi', 'amazon'), 'https://www.amazon.com/s?k=beige+sofa');
  assert.equal(new URL(shopSearch(PIECES.sofa, 'japandi', 'any')).searchParams.get('q'), 'beige sofa');
  assert.match(question(PIECES.sofa, 'japandi', 'amazon', {}, null, true), /come closest to.*\n[^]*"beige sofa", then "sofa" alone/);
});
test('the shop link uses a few everyday words for every piece, style and color', () => {
  for (const style of ['japandi', 'midcentury', 'scandinavian'] as const) for (const p of Object.values(PIECES)) for (const color of [undefined, 'warm clay #B9826A', 'dusty mauve #A88A99', 'fog #C9CDD0']) {
    const text = plainWords({ ...p, ...(color && p.kind !== 'plant' && { color }) }, style); assert.ok(text.split(' ').length <= 6, text); assert.doesNotMatch(text, /\d|inch|japandi|modern|scandi|#|,/i);
  }
  assert.equal(plainWords(PIECES.sectional, 'japandi'), 'beige sectional sofa');
});

const at = (kind: string) => cornerLayout.findIndex(p => p.piece.kind === kind);
const swap = (kind: string, size: object) => { const i = at(kind), old = cornerLayout[i]!; return troubles(corner, cornerLayout, i, replace(corner, old, { ...old.piece, ...size })); };
test('a product of the same size fits, and its back stays on the wall', () => {
  for (const [i, p] of cornerLayout.entries()) assert.deepEqual(troubles(corner, cornerLayout, i, p), [], p.piece.name);
  const old = cornerLayout[at('sofa')]!, now = replace(corner, old, { ...old.piece, d: 41 });
  assert.equal(now.x - now.piece.d / 2, old.x - old.piece.d / 2);
});
test('a product that doesn’t fit says why', () => {
  assert.deepEqual(swap('sofa', { w: 108 }).slice(0, 1), ['Runs into the floor lamp']);
  assert.match(swap('dresser', { d: 46 }).join(), /door|bed|walk/);
  assert.match(swap('table', { w: 72, d: 36, shape: 'rectangular' }).join(), /walk/);
  assert.match(swap('bed', { d: 160 }).join(), /Too big|Runs into/);
});

test('a budget is shared out, and picks change what is left', () => {
  const none = new Map<number, Found>(), all = cornerLayout.map((_, i) => share(i, cornerLayout, none, 3000)!), sofa = at('sofa');
  assert.ok(Math.abs(all.reduce((a, b) => a + b) - 3000) <= 5 * all.length); // each is rounded to 10
  assert.equal(Math.max(...all), all[sofa]);
  const picks = new Map([[sofa, found({ price: 1499.99 })], [at('rug'), found()]]);
  assert.deepEqual(sum(picks, 3000), { spent: 1499.99, unpriced: 1, left: 1500.01 });
  assert.equal(sum(picks, 1000).left, -499.99);
  assert.ok(share(at('coffee'), cornerLayout, picks, 3000)! < all[at('coffee')]!);
  assert.equal(share(sofa, cornerLayout, picks, null), null);
  assert.deepEqual(['3000', '$3,000', '3k', '$2.5k', 'lots', '-5', ''].map(parseBudget), [3000, 3000, 3000, 2500, null, null, null]);
});
test('picked colors reach the paint and the search', () => {
  assert.deepEqual(paints({ wall: 'sage', accent: 'dusty pink' }), { wall: '#B4BFA0', accent: '#C99A92', fabric2: '#C99A92', throw: '#C99A92' });
  assert.deepEqual(paints({ wall: 'no such color' }), {});
  for (const p of PARTS) assert.equal(new Set(CHOICES[p].of.map(c => c.name)).size, CHOICES[p].of.length);
  assert.equal(words(PIECES.sofa, 'japandi', { fabric: 'rust' }), 'Japandi rust sofa 88 inch');
  assert.equal(words(PIECES.armchair, 'japandi', { accent: 'dusty pink' }), 'Japandi dusty pink armchair 28 inch'.replace('28', String(PIECES.armchair.w)));
  assert.match(question(PIECES.sofa, 'japandi', 'amazon', { fabric: 'rust' }, 830), /about \$830/);
  assert.doesNotMatch(question(PIECES.sofa, 'japandi', 'amazon'), /Budget/);
});
test('a pick kept from an earlier visit still has to be a product page', () => {
  assert.deepEqual(revive({ ...found({ price: 20, w: 80 }), url: `${A}?tag=x` }), found({ price: 20, w: 80 }));
  for (const url of ['javascript:alert(1)', 'https://example.com/dp/B0AAAAAAA1', undefined]) assert.equal(revive({ ...found(), url }), null);
  assert.equal(revive(null), null);
});

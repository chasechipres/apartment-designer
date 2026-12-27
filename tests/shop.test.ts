import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES } from '../src/plan/pieces.ts';
import { corner, cornerLayout } from '../src/plan/examples.ts';
import { replace, troubles } from '../src/shop/fit.ts';
import { coat, matches, question, shopSearch, sized, unsaid, words, type Found } from '../src/shop/links.ts';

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
test('things that look different are left out: form, color, or a width far off', () => {
  const m = matches(answer({ ...good, form_matches: 'no' }, { ...good, url: B, width: 120 }, { ...good, url: W, color_matches: 'no' }), sources, PIECES.sofa, 'any');
  assert.equal(m.found.length, 0);
  assert.equal(m.dropped, 6);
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
  assert.deepEqual(matches('Sorry, nothing.', sources, PIECES.sofa, 'amazon'), { found: [], dropped: 0 });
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
  assert.equal(shopSearch(PIECES.sofa, 'japandi', 'amazon'), 'https://www.amazon.com/s?k=Japandi+oatmeal+beige+sofa+88+inch');
  assert.equal(new URL(shopSearch(PIECES.sofa, 'japandi', 'any')).searchParams.get('q'), 'Japandi oatmeal beige sofa 88 inch');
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

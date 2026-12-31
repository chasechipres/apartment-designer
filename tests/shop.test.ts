import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES } from '../src/plan/pieces.ts';
import { corner, cornerLayout } from '../src/plan/examples.ts';
import { CHOICES, PARTS, paints } from '../src/scene/colors.ts';
import { parseBudget, share, sum } from '../src/shop/budget.ts';
import { replace, troubles } from '../src/shop/fit.ts';
import { amazon, coat, range, revive, sized, typed, wayfair, words, type Found } from '../src/shop/links.ts';

const A = 'https://www.amazon.com/a-sofa/dp/B0AAAAAAA1', STYLES = ['japandi', 'midcentury', 'scandinavian'] as const;
const found = (over: Partial<Found> = {}): Found => ({ url: A, shop: 'Amazon', name: 'A', price: null, w: null, d: null, h: null, shape: null, color: null, hex: null, material: null, ...over });

test('a product is drawn at its listed size and color', () => {
  assert.deepEqual((({ w, d, h }) => [w, d, h])(sized(PIECES.sofa, found({ w: 80, h: 30 }))), [80, 37, 30]);
  assert.equal(sized(PIECES.coffee, found({ shape: 'round' })).shape, 'round');
  assert.deepEqual(coat(PIECES.sofa, found({ hex: '#336699' })), { fabric: '#336699' });
  assert.equal(typeof coat(PIECES.bed, found({ hex: '#336699', material: 'velvet' })).wood, 'string');
  assert.equal(Array.isArray(coat(PIECES.bed, found({ hex: '#996633', material: 'oak' })).wood), true);
});
test('every piece has a search of its own in every style, with its color and real size', () => {
  const all = STYLES.flatMap(style => Object.values(PIECES).map(p => words(p, style)));
  assert.equal(new Set(all).size, 45);
  for (const w of all) { assert.doesNotMatch(w, /FORM|SIZE|undefined|NaN| {2}/); assert.ok(w.split(' ').length <= 14, w); }
  assert.equal(words(PIECES.sofa, 'japandi'), 'oatmeal linen 3 seater sofa light wood legs 88 inch');
  assert.equal(words(PIECES.coffee, 'midcentury'), 'walnut oval mid century modern coffee table with shelf 44 inch');
  assert.equal(words(PIECES.sectional, 'scandinavian'), 'light gray Scandinavian L shaped sectional sofa left chaise 102 inch');
  assert.match(words(PIECES.rug, 'japandi'), /wool area rug 8x10$/); assert.match(words({ ...PIECES.rug, shape: 'round', w: 96, d: 96 }, 'japandi'), /round area rug 8 ft$/);
  assert.match(words(PIECES.lamp, 'japandi'), /60 inch tall$/);
});
test('the links open each shop’s own search, and Amazon’s at the prices the budget leaves', () => {
  const a = new URL(amazon('beige sofa & chair', 830)), w = new URL(wayfair('beige sofa & chair'));
  assert.deepEqual([a.origin + a.pathname, Object.fromEntries(a.searchParams)], ['https://www.amazon.com/s', { k: 'beige sofa & chair', i: 'garden', rh: 'p_36:33200-83000' }]);
  assert.deepEqual([w.origin + w.pathname, Object.fromEntries(w.searchParams)], ['https://www.wayfair.com/keyword.php', { keyword: 'beige sofa & chair' }]);
  for (const none of [null, 0]) { assert.equal(range(none), null); assert.equal(new URL(amazon('sofa', none)).searchParams.has('rh'), false); }
});
test('what someone types becomes a pick with all of its sizes, or says what to fix', () => {
  const said = { price: '$1,299.99', w: '80 in', d: '36"', h: '31.5' };
  assert.deepEqual(typed(PIECES.sofa, said), found({ url: null, shop: '', name: '', price: 1299.99, w: 80, d: 36, h: 31.5 }));
  assert.deepEqual(typed(PIECES.rug, { price: '200', w: '96', d: '120', h: '' }), found({ url: null, shop: '', name: '', price: 200, w: 120, d: 96 }), 'a rug has no height, and its long side is its width');
  for (const [over, wrong] of [[{ price: '' }, 'price'], [{ price: 'free' }, 'price'], [{ w: '' }, 'w'], [{ w: '7' }, 'w'], [{ d: '9999' }, 'd'], [{ h: 'tall' }, 'h']] as const) { const r = typed(PIECES.sofa, { ...said, ...over }); assert.equal('wrong' in r && r.wrong, wrong); }
  const red = { ...PIECES.sofa, color: 'red #aa0000' };
  assert.equal(sized(red, typed(PIECES.sofa, said) as Found).color, red.color); assert.equal(sized(red, found()).color, undefined);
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
  assert.equal(words(PIECES.sofa, 'japandi', { fabric: 'rust' }), 'rust linen 3 seater sofa light wood legs 88 inch');
  assert.match(words(PIECES.armchair, 'japandi', { accent: 'dusty pink' }), /^dusty pink linen/);
  assert.match(words({ ...PIECES.sofa, color: 'dusty mauve #A88A99' }, 'japandi', { fabric: 'rust' }), /^(purple|pink|gray) linen/);
});
test('a pick kept from an earlier visit is a product page, or a typed price and size', () => {
  const own = found({ url: null, shop: '', name: '', price: 20, w: 80, d: 30, h: 30 });
  assert.deepEqual(revive({ ...own, name: 'x', shop: 'y' }), own);
  for (const bad of [{ price: null }, { w: 9999 }, { d: 'x' }]) assert.equal(revive({ ...own, ...bad }), null);
  assert.deepEqual(revive({ ...found({ price: 20, w: 80 }), url: `${A}?tag=x` }), found({ price: 20, w: 80 }));
  for (const url of ['javascript:alert(1)', 'https://example.com/dp/B0AAAAAAA1', undefined]) assert.equal(revive({ ...found(), url }), null);
  assert.equal(revive(null), null);
});

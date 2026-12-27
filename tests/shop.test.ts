import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES } from '../src/plan/pieces.ts';
import { amazonSearch, finds, question, words } from '../src/shop/links.ts';

// What a real web search for this sofa returned on December 27, 2026, cut short.
const SOFAS = [
  { url: 'https://www.amazon.com/clp/B0DHZLZL3R', title: 'Japandi Minimalist Curved Sofa' }, { url: 'https://www.amazon.com/mr-waiba-Cushions/dp/B0DHZLZL3R?tag=someone-20', title: 'mr.waiba 88.5” Japandi Minimalist Curved Sofa, 3-Seater : Home & Kitchen' },
  { url: 'https://us.amazon.com/DJJXfhome-Minimalist/dp/B0D8W14JNG', title: 'DJJXfhome Light Beige Modern Curved Sofa' }, { url: 'https://www.amazon.com/japandi-furniture/s?k=japandi+furniture', title: 'Japandi Furniture Living Room' },
  { url: 'https://www.wayfair.com/keyword.php?keyword=japanese+sofa', title: 'Japanese Sofa' }, { url: 'https://www.wayfair.com/home/pdp/a-sofa-abc123.html', title: 'a sofa abc123' }, { url: 'https://www.walmart.com/ip/18133210268', title: 'www.walmart.com' }];

test('Amazon only shows Amazon product pages, each once, with no tracking on the link', () => {
  const all = finds(SOFAS, 'amazon');
  assert.deepEqual(all.map(f => f.url), ['https://www.amazon.com/clp/B0DHZLZL3R', 'https://us.amazon.com/DJJXfhome-Minimalist/dp/B0D8W14JNG']);
  assert.ok(all.every(f => f.shop === 'Amazon' && !f.title.includes('Home & Kitchen')));
});
test('any shop adds the others, but never a list of results', () => {
  assert.deepEqual(finds(SOFAS, 'any').map(f => f.shop), ['Amazon', 'Amazon', 'Wayfair', 'Walmart']);
});
test('look-alike addresses and shops that forbid links are left out', () => {
  const bad = ['http://www.amazon.com/x/dp/B0DHZLZL3R', 'https://amazon.com.example.org/dp/B0DHZLZL3R', 'https://notamazon.com/dp/B0DHZLZL3R', 'https://user@www.amazon.com/dp/B0DHZLZL3R', 'javascript:alert(1)', 'https://www.ikea.com/us/en/p/soderhamn-sofa-s1/', 'nonsense'];
  assert.deepEqual(finds(bad.map(url => ({ url, title: 'A sofa' })), 'any'), []);
});
test('the search says what fits, and the plain search is a search', () => {
  assert.equal(words(PIECES.sofa, 'japandi'), 'Japandi beige linen 3 seat sofa with wood base 88 inch');
  assert.match(question(PIECES.sofa, 'japandi', 'amazon'), /at most 90 wide, 39 deep/);
  assert.equal(new URL(amazonSearch(PIECES.sofa, 'japandi')).pathname, '/s');
});

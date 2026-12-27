import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildId } from '../scripts/build-id.ts';

test('page.json names this exact build, so an old Claude page can be spotted', () => {
  const page = JSON.parse(readFileSync(new URL('../page.json', import.meta.url), 'utf8')) as { link: string; build: string };
  assert.equal(page.build, buildId(), 'run npm run page and commit page.json');
  assert.match(page.link, /^https:\/\/claude\.ai\/artifact\/\w+$/);
});

test("Claude's comment tool stays off the room, where it takes the left click", () => {
  const page = JSON.parse(readFileSync(new URL('../page.json', import.meta.url), 'utf8')) as { uses: { ui: { claims: string[] } } };
  assert.ok(page.uses.ui.claims.includes('comment'));
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<canvas id="room"[^>]* data-uncommentable/);
});

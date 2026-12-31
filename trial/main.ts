// A test page, not the app: upload a plan, fix it, walk in. npx vite trial
import { loadTextures } from '../src/app/assets.ts';
import { View } from '../src/app/view.ts';
import { Walk } from '../src/app/walk.ts';
import { AFTERNOON, Bake, cornersOf, grids, tables, unpack } from '../src/light/bake.ts';
import { Floor } from '../src/plan/path.ts';
import { check } from '../src/plan/checks.ts';
import { build } from '../src/scene/apartment.ts';
import { settle, type Draft } from './old/draft.ts';
import { decorate } from './old/home.ts';
import { PlanScreen } from './old/plan.ts';

const screen = new PlanScreen(), canvas = document.getElementById('view') as HTMLCanvasElement, log: Record<string, unknown> = {};
async function enter(draft: Draft) {
  let t = performance.now(); const lap = () => { const n = Math.round(performance.now() - t); t = performance.now(); return n; };
  const { apartment } = settle(draft), home = decorate(apartment); log.furnish = lap(); log.pieces = home.layout.map(p => p.piece.name); log.problems = check(home.apartment, home.layout).length;
  const parts = build(home.apartment, home.layout, home.pictures, home.curtains), n = cornersOf(parts), bake = new Bake(home.apartment, parts, ['japandi'], AFTERNOON, tables(n, 1)); log.corners = n; log.build = lap();
  bake.direct(0, n, 3); for (const [i, rays] of [10, 16].entries()) { bake.gather(0, n, rays, i + 1); bake.settle(); } bake.smooth(grids(parts), 3); log.light = lap(); // rough on purpose, and on one core
  const light = unpack(bake.pack(0)), by = new Map<string, Float32Array>(); let o = 0;
  for (const p of parts) { const m = p.geometry.getAttribute('position').count * 3; by.set(`${p.piece} ${p.material}`, light.subarray(o, o += m)); }
  const view = await View.open(canvas, home.apartment, parts, await loadTextures(), true); view.style('japandi'); view.shine((p, m) => by.get(`${p} ${m}`)!); view.resize(innerWidth, innerHeight);
  const r = home.apartment.rooms.find(q => q.kind === 'living')!.rect, floor = new Floor(home.apartment, home.layout), walk = new Walk(canvas, view.camera, floor, [r.x + r.w * .85, r.y + r.h * .85], [r.x + r.w * .3, 40, r.y + r.h * .3]);
  let last = performance.now(), frames = 0; const loop = (now: number) => { const moving = walk.step(now - last); last = now; view.frame(now, moving); log.frames = ++frames; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
screen.onDone = d => { log.rooms = settle(d).apartment.rooms.map(r => [r.name, r.rect.w, r.rect.h]); enter(d).catch((e: unknown) => { log.error = String((e as Error).stack ?? e); }); };
screen.start(); Object.assign(window, { log, screen });

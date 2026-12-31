// A test page, not the app: upload a plan, fix it, walk in. npx vite trial
import { loadTextures } from '../src/app/assets.ts';
import { View } from '../src/app/view.ts';
import { Walk } from '../src/app/walk.ts';
import { cornersOf } from '../src/light/bake.ts';
import { Floor } from '../src/plan/path.ts';
import { build } from '../src/scene/apartment.ts';
import LightWorker from './light.worker.ts?worker&inline';
import { settle, type Draft } from './old/draft.ts';
import { decorate } from './old/home.ts';
import { PlanScreen } from './old/plan.ts';

const screen = new PlanScreen(), canvas = document.getElementById('view') as HTMLCanvasElement, report = document.getElementById('report')!, seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
async function enter(draft: Draft) {
  const start = performance.now(), home = decorate(settle(draft).apartment), parts = build(home.apartment, home.layout, home.pictures, home.curtains), furnished = performance.now() - start;
  const view = await View.open(canvas, home.apartment, parts, await loadTextures(), new URLSearchParams(location.search).has('webgl'));
  const paint = (light: Float32Array) => { const by = new Map<string, Float32Array>(); let o = 0; for (const p of parts) { const m = p.geometry.getAttribute('position').count * 3; by.set(`${p.piece} ${p.material}`, light.subarray(o, o += m)); } view.shine((p, m) => by.get(`${p} ${m}`)!); };
  view.style('japandi'); paint(new Float32Array(cornersOf(parts) * 3).fill(.2)); // even light until the real one is ready
  const fit = () => view.resize(canvas.clientWidth, canvas.clientHeight); new ResizeObserver(fit).observe(canvas); fit();
  const living = home.apartment.rooms.find(q => q.kind === 'living') ?? home.apartment.rooms[0]!, r = living.rect, walk = new Walk(canvas, view.camera, new Floor(home.apartment, home.layout), [r.x + r.w * .85, r.y + r.h * .85], [r.x + r.w * .3, 40, r.y + r.h * .3]);
  document.getElementById('walking')!.hidden = false;
  let light = 'still measuring', last = performance.now(), best = 0;
  const began = performance.now(), w = new LightWorker(); w.onmessage = e => { light = seconds(performance.now() - began); paint(e.data as Float32Array); view.touch(); w.terminate(); }; w.onerror = () => { light = 'failed'; }; w.postMessage(home);
  const loop = (now: number) => {
    requestAnimationFrame(loop); const moving = walk.step(now - last); last = now; view.frame(now, moving);
    const q = view.quality; best = q.fps || best;
    const text = `Read: ${screen.took ? seconds(screen.took) : 'no'}. Furnished: ${seconds(furnished)}. Light: ${light}. ${q.kind}${best ? `, ${best} frames a second` : ''}.`; if (report.textContent !== text) report.textContent = text;
  }; requestAnimationFrame(loop);
}
screen.onDone = d => { void enter(d).catch((e: unknown) => { document.getElementById('walking')!.hidden = false; report.textContent = `It didn't open: ${e instanceof Error ? e.message : String(e)}`; }); };
document.getElementById('again')!.onclick = () => location.reload();
screen.start();

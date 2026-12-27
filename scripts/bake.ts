// Measures the light of the example apartment, on every core. Run it again after changing the plan, the furniture or the colors.
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { AFTERNOON, Bake, cornersOf, tables, type Tables } from '../src/light/bake.ts';
import { STYLE_ORDER, apartment, parts } from '../src/scene/shown.ts';

type Job = { do: 'direct' | 'gather'; from: number; to: number; rays: number; pass: number };
const scene = parts();
if (!isMainThread) {
  const bake = new Bake(apartment, scene, STYLE_ORDER, AFTERNOON, workerData as Tables);
  parentPort!.on('message', (j: Job) => { if (j.do === 'direct') bake.direct(j.from, j.to); else bake.gather(j.from, j.to, j.rays, j.pass); parentPort!.postMessage('done'); });
} else {
  const quick = process.argv.includes('--quick'), start = performance.now(), n = cornersOf(scene), shared = tables(n, STYLE_ORDER.length), bake = new Bake(apartment, scene, STYLE_ORDER, AFTERNOON, shared);
  const workers = Array.from({ length: availableParallelism() }, () => new Worker(new URL(import.meta.url), { workerData: shared }));
  const run = (job: Pick<Job, 'do' | 'rays' | 'pass'>) => new Promise<void>((done, fail) => {
    const size = 1500, total = Math.ceil(n / size);
    let sent = 0, back = 0;
    for (const w of workers) {
      const give = () => { if (sent < total) { const k = sent++; w.postMessage({ ...job, from: k * size, to: Math.min(n, (k + 1) * size) } satisfies Job); } };
      w.removeAllListeners(); w.on('error', fail); w.on('message', () => { if (++back === total) done(); else give(); });
      give();
    }
  });
  await run({ do: 'direct', rays: 0, pass: 0 });
  console.log(`${n} corners, direct light after ${Math.round(performance.now() - start)} ms`);
  const passes = quick ? [16, 16, 32] : [32, 32, 48, 256];
  for (const [i, rays] of passes.entries()) { await run({ do: 'gather', rays, pass: i + 1 }); bake.settle(); console.log(`bounce ${i + 1} after ${Math.round(performance.now() - start)} ms`); }
  const flat = Uint8Array.from(scene.flatMap(p => new Array<number>(p.geometry.getAttribute('position').count).fill(p.piece === null && ['wall', 'floor', 'ceiling'].includes(p.material) ? 1 : 0)));
  bake.smooth(flat, 3);
  mkdirSync(new URL('../assets', import.meta.url), { recursive: true });
  writeFileSync(new URL('../assets/light.json', import.meta.url), JSON.stringify({ corners: n, styles: Object.fromEntries(STYLE_ORDER.map((s, i) => [s, Buffer.from(bake.pack(i)).toString('base64')])) }) + '\n');
  for (const w of workers) void w.terminate();
}

// Compares what was read from each picture with the sizes it was drawn from. node trial/score.ts <pictures> <answers>
import { readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
import { apply, homography, warp, type Grey } from './flat.ts';
import { grow, lines, snap, type Box } from './lines.ts';
import { read } from './old/read.ts';
import { settle } from './old/draft.ts';
import { parseLength } from '../src/plan/scale.ts';

const [pics, answers] = process.argv.slice(2) as [string, string];
type Room = [number, number, number, number, string?, string?]; type Gap = [string, number, number, number, number];
const all = JSON.parse(readFileSync(`${pics}/read.json`, 'utf8')) as Record<string, { width?: string; corners?: [number, number][]; rooms: Record<string, Room>; gaps: Gap[] }>;
const mid = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? NaN, r1 = (n: number) => n.toFixed(1);
const total: Record<string, number[]> = {};
for (const file of readdirSync(pics).filter(f => /\.(png|jpg)$/.test(f)).sort()) {
  const id = file[0]!, said = all[id]!, truth = JSON.parse(readFileSync(`${answers}/${id}.json`, 'utf8'));
  const { data, info } = await sharp(`${pics}/${file}`).greyscale().raw().toBuffer({ resolveWithObject: true });
  let pic: Grey = { data, width: info.width, height: info.height };
  const boxOf = (r: Room): Box => [r[0], r[1], r[2], r[3]];
  let rooms = Object.entries(said.rooms).map(([name, r]) => ({ name, box: boxOf(r), size: r[4] ? [parseLength(r[4]), parseLength(r[5]!)] : null })), gaps = said.gaps;
  const bent = rooms;
  if (said.corners) { // straighten it by the four outside corners
    const c = said.corners, far = (a: number, b: number) => Math.hypot(c[a]![0] - c[b]![0], c[a]![1] - c[b]![1]), W = Math.round((far(0, 1) + far(2, 3)) / 2), H = Math.round((far(1, 2) + far(3, 0)) / 2), m = 30, to = [[m, m], [m + W, m], [m + W, m + H], [m, m + H]] as [number, number][];
    const go = homography(c, to); pic = warp(pic, homography(to, c), W + 2 * m, H + 2 * m);
    rooms = rooms.map(r => { const a = apply(go, r.box[0], r.box[1]), b = apply(go, r.box[2], r.box[3]); return { ...r, box: [...a, ...b] as Box }; });
    gaps = gaps.map(([t, a, b, d, e]) => [t, ...apply(go, a, b), ...apply(go, d, e)]);
  }
  const mask = lines(pic), known = truth.rooms[0].rect.w as number; // the living room's width, for the way with no AI
  const answer = (list: typeof rooms) => JSON.stringify({ plan: true, rooms: list.map(r => ({ name: r.name, kind: /BED/.test(r.name) ? 'bedroom' : { BATH: 'bath', KITCHEN: 'kitchen', CLOSET: 'closet' }[r.name] ?? 'living', box: r.box, size: r.size })),
    doors: gaps.filter(g => g[0] === 'door' || g[0] === 'entry').map(g => ({ at: [(g[1] + g[3]) / 2, (g[2] + g[4]) / 2], width: null })), openings: gaps.filter(g => g[0] === 'opening').map(g => ({ at: [(g[1] + g[3]) / 2, (g[2] + g[4]) / 2], length: Math.hypot(g[1] - g[3], g[2] - g[4]) })), windows: gaps.filter(g => g[0] === 'window').map(g => ({ at: [(g[1] + g[3]) / 2, (g[2] + g[4]) / 2], length: Math.hypot(g[1] - g[3], g[2] - g[4]) })),
    measured: said.width ? [{ from: [Math.min(...list.map(r => r.box[0])), 0], to: [Math.max(...list.map(r => r.box[2])), 0], inches: parseLength(said.width) }] : [] });
  const errors = (sizes: Record<string, [number, number]>) => truth.rooms.flatMap((t: { name: string; rect: { w: number; h: number } }) => { const s = sizes[t.name]; return s ? [Math.abs(s[0] - t.rect.w), Math.abs(s[1] - t.rect.h)] : [99, 99]; }) as number[];
  const print = (way: string, e: number[]) => { (total[way] ??= []).push(...e); console.log(`${id} ${way.padEnd(34)} middle ${r1(mid(e))}  worst ${r1(Math.max(...e))}  within 3 in: ${e.filter(v => v <= 3).length}/${e.length}`); };
  const through = (list: typeof rooms) => { const r = read(answer(list), 9999, 9999)!, { apartment, lost, over } = settle(r.draft); return { r, apartment, lost, over, sizes: Object.fromEntries(apartment.rooms.map(q => [q.name, [q.rect.w, q.rect.h] as [number, number]])) }; };
  const bare = (list: typeof rooms, by: number) => Object.fromEntries(list.map(r => [r.name, [(r.box[2] - r.box[0]) * by, (r.box[3] - r.box[1]) * by] as [number, number]]));
  const one = (list: typeof rooms) => { const l = list.find(r => r.name === 'LIVING')!; return known / (l.box[2] - l.box[0]); };
  const taps = rooms.map(r => ({ ...r, box: grow(mask, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2) })), snapped = rooms.map(r => ({ ...r, box: snap(mask, r.box) }));
  print('tap each room, one length', errors(bare(taps, one(taps))));
  if (said.corners) print('read, photo not straightened', errors(bare(bent, one(bent))));
  print('read, one length, no printed sizes', errors(bare(rooms, one(rooms))));
  print('  same, snapped to lines', errors(bare(snapped, one(snapped))));
  const full = through(snapped); print('read, snapped, printed sizes', errors(full.sizes));
  // doors, in inches from the drawing's own corner
  const scale = full.r.scaled ? full.r.scale : one(snapped), t0 = truth.rooms.map((q: { name: string; rect: { x: number; y: number } }) => { const s = snapped.find(r => r.name === q.name)!; return [q.rect.x - s.box[0] * scale, q.rect.y - s.box[1] * scale]; }), ox = mid(t0.map((q: number[]) => q[0]!)), oy = mid(t0.map((q: number[]) => q[1]!));
  const off: number[] = [], wide: number[] = []; let missed = 0;
  for (const g of truth.gaps as { type: string; rect: { x: number; y: number; w: number; h: number } }[]) {
    const c = [g.rect.x + g.rect.w / 2, g.rect.y + g.rect.h / 2], best = gaps.filter(q => q[0] === g.type).map(q => ({ q, d: Math.hypot((q[1] + q[3]) / 2 * scale + ox - c[0]!, (q[2] + q[4]) / 2 * scale + oy - c[1]!) })).sort((a, b) => a.d - b.d)[0];
    if (!best || best.d > 18) { missed++; continue; }
    off.push(best.d); wide.push(Math.abs(Math.hypot(best.q[1] - best.q[3], best.q[2] - best.q[4]) * scale - Math.max(g.rect.w, g.rect.h)));
  }
  console.log(`${id} doors, windows, openings: ${truth.gaps.length} drawn, ${missed} missed, ${gaps.length - truth.gaps.length + missed} extra; place off by ${r1(mid(off))} (worst ${r1(Math.max(...off))}), width off by ${r1(mid(wide))} (worst ${r1(Math.max(...wide))}); lost by the plan code ${full.lost.length}, rooms on top of each other ${full.over.length}; scale known ${full.r.scaled}\n`);
}
for (const [way, e] of Object.entries(total)) console.log(`ALL ${way.padEnd(34)} middle ${r1(mid(e))}  worst ${r1(Math.max(...e))}  within 3 in: ${e.filter(v => v <= 3).length}/${e.length}`);

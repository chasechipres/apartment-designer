// How much a less exact reading matters: the same answers with every side moved at random. node trial/shaky.ts <pictures> <answers>
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { lines, snap, type Box } from './lines.ts';
const [pics, answers] = process.argv.slice(2) as [string, string], all = JSON.parse(readFileSync(`${pics}/read.json`, 'utf8'));
const mid = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
for (const shake of [0, 6, 12]) {
  const raw: number[] = [], fixed: number[] = [];
  for (const id of ['1', '2', '3', '4', '6']) {
    const { data, info } = await sharp(`${pics}/${id}.png`).greyscale().raw().toBuffer({ resolveWithObject: true }), mask = lines({ data, width: info.width, height: info.height }), truth = JSON.parse(readFileSync(`${answers}/${id}.json`, 'utf8'));
    for (const t of truth.rooms) for (let k = 0; k < 5; k++) {
      const box = (all[id].rooms[t.name] as number[]).slice(0, 4).map(v => v + (Math.random() * 2 - 1) * shake) as Box, s = snap(mask, box);
      for (const [b, to] of [[box, raw], [s, fixed]] as const) to.push(Math.abs((b[2] - b[0]) * truth.scale - t.rect.w), Math.abs((b[3] - b[1]) * truth.scale - t.rect.h));
    }
  }
  for (const [n, v] of [['as read', raw], ['snapped', fixed]] as const) console.log(`up to ${shake} px off, ${n}: middle ${mid(v).toFixed(1)} in, worst ${Math.max(...v).toFixed(1)}, within 3 in ${(v.filter(x => x <= 3).length / v.length * 100).toFixed(0)}%`);
}

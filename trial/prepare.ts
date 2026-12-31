// Shrinks a picture to what a Claude page sends (1.2 megapixels) and turns it upright. node trial/prepare.ts <out> <name=picture>...
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { homography, warp } from './flat.ts';
import { level } from './turn.ts';
import { lines } from './lines.ts';
import { tilt } from './level.ts';
const [out, ...all] = process.argv.slice(2) as [string, ...string[]];
for (const a of all) {
  const [name, file] = a.split('=') as [string, string], meta = await sharp(file).metadata(), by = Math.min(1, Math.sqrt(1.2e6 / (meta.width * meta.height)));
  const { data, info } = await sharp(file).resize(Math.round(meta.width * by)).flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true }), p = { data, width: info.width, height: info.height };
  const start = performance.now(), deg = tilt(lines(p)), t = level(p.width, p.height, deg), ms = Math.round(performance.now() - start), flat = warp(p, homography(t.to, t.from), t.width, t.height, 255), fit = Math.min(1, Math.sqrt(1.2e6 / (t.width * t.height)));
  await sharp(Buffer.from(flat.data), { raw: { width: t.width, height: t.height, channels: 1 } }).resize(Math.round(t.width * fit)).png().toFile(`${out}/${name}.png`);
  writeFileSync(`${out}/${name}.turn.json`, JSON.stringify({ by, fit, map: homography(t.from, t.to) }));
  console.log(name, `${meta.width}x${meta.height}`, `turned ${deg.toFixed(1)} degrees in ${ms} ms, now ${Math.round(t.width * fit)}x${Math.round(t.height * fit)}`);
}

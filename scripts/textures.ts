// Draws every texture, so nothing is downloaded and nothing needs a license. Red is the tone (light or dark side of the grain), green and blue are the bumps.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { fbm, hash, noise, random } from '../src/scene/noise.ts';

const out = new URL('../assets/', import.meta.url);
mkdirSync(out, { recursive: true });
const clamp = (v: number) => Math.min(1, Math.max(0, v));
type Draw = (u: number, v: number) => [tone: number, height: number];

async function surface(name: string, draw: Draw, size = 1024) {
  const tone = new Float32Array(size * size), high = new Float32Array(size * size), px = Buffer.alloc(size * size * 3);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) [tone[i], high[i]] = draw(x / size, y / size) as [number, number];
  const at = (x: number, y: number) => high[((y + size) % size) * size + (x + size) % size]!;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * 2, dy = (at(x, y - 1) - at(x, y + 1)) * 2, l = 1 / Math.hypot(dx, dy, 1);
    px[i * 3] = clamp(tone[i]!) * 255; px[i * 3 + 1] = (dx * l * .5 + .5) * 255; px[i * 3 + 2] = (dy * l * .5 + .5) * 255;
  }
  const { size: bytes } = await sharp(px, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 86, smartSubsample: true, effort: 5 }).toFile(new URL(`${name}.webp`, out).pathname);
  console.log(name, Math.round(bytes / 1024), 'KB');
}
// the grain runs along u
function grain(u: number, v: number, sx = 0, sy = 0) {
  const w = fbm(u * 3 + sx, v * 14 + sy, 3) * 2.2, ring = Math.sin((v * 16 + w + sy) * 6.283), fiber = fbm(u * 10 + sx, v * 260 + sy, 3), pore = noise(u * 26 + sx, v * 420 + sy) > .8 ? 1 : 0;
  return { tone: .5 + ring * .16 + (fiber - .5) * .75, pore, fiber };
}
await surface('wood', (u, v) => { const g = grain(u, v); return [clamp(g.tone + .22) - g.pore * .18, g.fiber * .35 - g.pore * .3]; });
await surface('floor', (u, v) => {
  const rows = 8, r = Math.floor(v * rows), uu = (u + hash(r, 3)) % 1, k = Math.floor(uu * 2), id = hash(r, k + 11), fv = v * rows - r, fu = uu * 2 - k, g = grain(uu * .55 + id * 9, fv * .12 + id * 31, id * 40, r * 5);
  const joint = clamp(Math.min(Math.min(fv, 1 - fv) * 150, Math.min(fu, 1 - fu) * 512) / 1.6);
  return [clamp(g.tone * .75 + .12 + (id - .5) * .5) * (.72 + .28 * joint) - (1 - joint) * .5, joint * 1.1 + g.fiber * .22 - g.pore * .12];
});
await surface('linen', (u, v) => {
  const n = 128, warp = Math.sin(u * n * 6.283 + (noise(v * 90, u * 6, 90, 6) - .5) * 1.4), weft = Math.sin(v * n * 6.283 + (noise(u * 90, v * 6, 90, 6) - .5) * 1.4), over = (Math.floor(u * n) + Math.floor(v * n)) & 1;
  const thread = over ? Math.abs(warp) : Math.abs(weft), slub = fbm(u * 8, v * 128, 2, 8, 128) * .5 + fbm(u * 128, v * 8, 2, 128, 8) * .5;
  return [.5 + (thread - .6) * .3 + (slub - .5) * 1.1, thread * .85 + slub * .6];
});
await surface('pile', (u, v) => {
  const n = fbm(u * 128, v * 128, 2, 128, 128), patch = fbm(u * 5, v * 5, 3, 5, 5), rib = Math.pow(Math.abs(Math.sin(v * 26 * Math.PI)), .5);
  return [.5 + (n - .5) * .8 + (patch - .5) * .3 - (1 - rib) * .5, n * 2.4 + rib * 1.8];
});
await surface('plaster', (u, v) => { const n = fbm(u * 6, v * 6, 5, 6, 6); return [.5 + (n - .5) * .5, n * 2.2 + fbm(u * 90, v * 90, 2, 90, 90) * .16]; }, 512);

// Pictures and the view outside. Upside down, since the app reads textures from the bottom.
const picture = async (name: string, w: number, h: number, body: string, quality = 84) =>
  console.log(name, Math.round((await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).flip().webp({ quality, effort: 5 }).toFile(new URL(`${name}.webp`, out).pathname)).size / 1024), 'KB');
const W = 1024, H = 635, page = `<rect width="${W}" height="${H}" fill="#EFE8DA"/>`, next = random(29);
let ink = '';
for (let k = 0; k < 60; k++) {
  const x = W * .5 + (next() - .5) * 26, y = H * .46 + (next() - .5) * 26, r = H * .36 + (next() - .5) * 34, a = .5 + next() * .3, b = 5.7 + next() * .5;
  ink += `<path d="M${x + r * Math.cos(a)} ${y + r * Math.sin(a)}A${r} ${r} 0 1 1 ${x + r * Math.cos(b)} ${y + r * Math.sin(b)}" stroke-width="${3 + next() * 14}" opacity="${.16 + next() * .3}"/>`;
}
await picture('ink', W, H, `${page}<g fill="none" stroke="#2B2A26" stroke-linecap="round">${ink}</g><rect x="${W * .22}" y="${H * .84}" width="${W * .56}" height="6" fill="#6E7763"/>`);
await picture('shapes', W, H, `${page}<rect x="${W * .12}" y="${H * .12}" width="${W * .4}" height="${H * .76}" fill="#D9A441"/><circle cx="${W * .52}" cy="${H * .56}" r="${H * .32}" fill="#7A2430"/><rect x="${W * .66}" y="${H * .12}" width="${W * .22}" height="${H * .42}" fill="#2F4B57"/>`);
await picture('sky', W, H, `${page}<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#8FB4CC"/><stop offset=".62" stop-color="#E9EEF0"/><stop offset=".64" stop-color="#5E94B8"/><stop offset="1" stop-color="#2F5D7C"/></linearGradient></defs><rect x="${W * .1}" y="${H * .1}" width="${W * .8}" height="${H * .8}" fill="url(#a)"/>`);
let waves = '';
for (const [k, fill] of ['#C9DAD8', '#8FB3B5', '#4F7F93', '#27486B'].entries()) { const y = H * (.38 + k * .14); waves += `<path d="M0 ${y}C${W * .2} ${y - 70 + k * 14} ${W * .32} ${y + 60} ${W * .54} ${y}S${W * .86} ${y - 56} ${W} ${y + 8}V${H}H0Z" fill="${fill}"/>`; }
await picture('waves', W, H, `${page}<circle cx="${W * .72}" cy="${H * .22}" r="${H * .1}" fill="#D9BF94"/>${waves}`);
const arch = (x: number, w: number, top: number, fill: string) => `<path d="M${W * x} ${H}V${H * top + W * w / 2}a${W * w / 2} ${W * w / 2} 0 0 1 ${W * w} 0V${H}Z" fill="${fill}"/>`;
await picture('arches', W, H, `${page}${arch(.08, .4, .1, '#C0673F')}${arch(.15, .26, .3, '#E6C9A0')}${arch(.54, .36, .34, '#1F4E9C')}${arch(.62, .2, .55, '#7C7F4B')}`);
await picture('suns', W, H, `${page}${[['#B4532F', .8], ['#EFE8DA', .69], ['#DDA23A', .6], ['#EFE8DA', .49], ['#2E6B68', .4], ['#EFE8DA', .29], ['#B4532F', .2]].map(([fill, r]) => `<circle cx="${W * .5}" cy="${H * .92}" r="${H * Number(r)}" fill="${fill}"/>`).join('')}<rect y="${H * .92}" width="${W}" height="${H * .08}" fill="#D9A084"/>`);
await picture('grid', W, H, `${page}<g fill="#1E1F21">${[[.1, .12, .24, .76], [.37, .12, .27, .34], [.67, .54, .23, .34]].map(([x, y, w, h]) => `<rect x="${W * x!}" y="${H * y!}" width="${W * w!}" height="${H * h!}"/>`).join('')}</g><rect x="${W * .37}" y="${H * .54}" width="${W * .27}" height="${H * .34}" fill="#9A5A33"/><rect x="${W * .67}" y="${H * .12}" width="${W * .23}" height="${H * .34}" fill="#A9A8A4"/>`);
await picture('moon', W, H, `<rect width="${W}" height="${H}" fill="#1F3A45"/><circle cx="${W * .5}" cy="${H * .4}" r="${H * .24}" fill="#D8C9A6"/><path d="M0 ${H * .74}L${W * .24} ${H * .5}L${W * .42} ${H * .7}L${W * .66} ${H * .46}L${W} ${H * .78}V${H}H0Z" fill="#16262B"/><path d="M0 ${H * .88}L${W * .34} ${H * .7}L${W * .7} ${H * .86}L${W} ${H * .74}V${H}H0Z" fill="#6A2C40"/>`);
// trees out of focus, all the way round; the ends meet
const BW = 2048, BH = 512;
let trees = '';
for (let i = 0; i < 2600; i++) {
  const x = next() * BW, crown = fbm(x / 120, 3, 3, BW / 120), y = BH * (1.02 - next() * (.2 + crown * .62)), s = next(), r = 6 + next() * 20, fill = `hsl(${76 + s * 26},${20 + s * 16}%,${28 + next() * 38}%)`;
  for (const dx of [-BW, 0, BW]) if (x + dx > -60 && x + dx < BW + 60) trees += `<circle cx="${(x + dx).toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity=".55"/>`;
}
await picture('outside', BW, BH, `<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#CFE0EC"/><stop offset=".6" stop-color="#F3F1E8"/></linearGradient><filter id="b" x="-5%" width="110%"><feGaussianBlur stdDeviation="6"/></filter></defs><rect width="${BW}" height="${BH}" fill="url(#s)"/><g filter="url(#b)">${trees}</g>`, 80);

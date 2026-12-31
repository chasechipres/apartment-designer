// Gets a picture ready for Claude, and tidies what comes back.
import { tilt } from './level.ts';
import { lines, snap, type Box } from './lines.ts';
import { level } from './turn.ts';

const MOST = 1.15e6; // pixels. A Claude page shrinks bigger pictures to about 1.2 million, and then the positions would be off
function draw(image: CanvasImageSource, w: number, h: number, wide = w, high = h, turn?: (g: CanvasRenderingContext2D) => void): CanvasRenderingContext2D {
  const c = document.createElement('canvas'); c.width = wide; c.height = high;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; g.fillRect(0, 0, wide, high); turn?.(g); g.drawImage(image, 0, 0, w, h); return g;
}
const dark = (g: CanvasRenderingContext2D) => { const { width, height } = g.canvas, d = g.getImageData(0, 0, width, height).data, data = new Uint8Array(width * height); for (let i = 0; i < data.length; i++) data[i] = d[i * 4]! * .3 + d[i * 4 + 1]! * .59 + d[i * 4 + 2]! * .11; return lines({ data, width, height }); };
export async function upright(file: Blob) {
  const image = await createImageBitmap(file), by = Math.min(1, Math.sqrt(MOST / (image.width * image.height))), w0 = Math.round(image.width * by), h0 = Math.round(image.height * by);
  let g = draw(image, w0, h0), mask = dark(g);
  const deg = tilt(mask);
  if (Math.abs(deg) > .3) { const t = level(w0, h0, deg), s = Math.min(1, Math.sqrt(MOST / (t.width * t.height))), [x, y] = t.to[0]!; g = draw(image, w0, h0, Math.round(t.width * s), Math.round(t.height * s), q => { q.scale(s, s); q.translate(x, y); q.rotate(-deg * Math.PI / 180); }); mask = dark(g); }
  const blob = await new Promise<Blob>((done, fail) => g.canvas.toBlob(b => b ? done(b) : fail(new Error()), 'image/jpeg', .92));
  return { blob, w: g.canvas.width, h: g.canvas.height, tidy: (box: Box) => snap(mask, box) };
}
/** Claude's answer with every room moved to the drawn lines beside it. Anything unexpected is left for `read` to judge. */
export function snapped(text: string, tidy: (box: Box) => Box): string {
  try {
    const said = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { rooms?: { box?: unknown }[] };
    for (const r of said.rooms ?? []) if (Array.isArray(r.box) && r.box.length === 4 && r.box.every(Number.isFinite)) r.box = tidy(r.box as Box);
    return JSON.stringify(said);
  } catch { return text; }
}

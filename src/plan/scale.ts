import type { Piece, Point } from './types.ts';

/** Inches per pixel of a floor plan picture, from one length the person knows (a wall, a door) and its two ends in the picture. */
export function inchesPerPixel(from: Point, to: Point, inches: number): number {
  const pixels = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (!(pixels > 0)) throw new Error('Mark two different points');
  if (!(inches > 0)) throw new Error('The length has to be more than zero');
  return inches / pixels;
}

/** Reads a length as people type it: 12'6", 12 ft 6 in, 150 in, 3.8 m, 380 cm. A bare number is feet. Null when it isn't one. */
export function parseLength(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/[′’]/g, "'").replace(/[″”“]|''/g, '"');
  const metric = /^(\d+(?:\.\d+)?)\s*(cm|mm|m)$/.exec(t);
  if (metric) return Number(metric[1]) * { m: 100, cm: 1, mm: .1 }[metric[2] as 'm' | 'cm' | 'mm'] / 2.54;
  const inches = /^(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)$/.exec(t);
  if (inches) return Number(inches[1]);
  const feet = /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)?(?:\s*(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/.exec(t);
  return feet ? Number(feet[1]) * 12 + Number(feet[2] ?? 0) : null;
}
/** 150 -> 12′ 6″ */
export function feetAndInches(inches: number): string {
  const total = Math.round(inches), feet = Math.floor(total / 12), rest = total % 12;
  return feet === 0 ? `${rest}″` : rest === 0 ? `${feet}′` : `${feet}′ ${rest}″`;
}
/** A piece's size as people say it. */
export const sizeOf = (p: Piece) => ([['w', 'wide'], ['d', 'deep'], ...(p.kind === 'rug' ? [] : [['h', 'high']])] as ['w' | 'd' | 'h', string][]).map(([k, s]) => `${feetAndInches(p[k])} ${s}`).join(', ');

// Colors to pick for the room, on top of a style. Each has a plain name.
import type { Piece, PieceKind } from '../plan/types.ts';
import type { MaterialName } from './styles.ts';

export type Part = 'wall' | 'fabric' | 'wood' | 'accent';
type Paint = string | [light: string, dark: string];
export interface Choice { name: string; paint: Paint }
/** The names of the colors picked. What's missing stays as the style has it. */
export type Colors = Partial<Record<Part, string>>;
export type Paints = Partial<Record<MaterialName, Paint>>;
// picked by eye to sit well together in this room's light
export const CHOICES: Record<Part, { title: string; of: Choice[] }> = {
  wall: { title: 'Walls', of: [{ name: 'white', paint: '#F3F3F0' }, { name: 'oat', paint: '#E6DCCB' }, { name: 'sand', paint: '#D8C3A0' }, { name: 'sage', paint: '#B4BFA0' }, { name: 'pale blue', paint: '#BFD0DA' }, { name: 'terracotta', paint: '#C88D70' }, { name: 'slate blue', paint: '#56697A' }] },
  fabric: { title: 'Sofa', of: [{ name: 'oatmeal beige', paint: '#D8CFBF' }, { name: 'light gray', paint: '#C9CDD0' }, { name: 'charcoal gray', paint: '#4A4E51' }, { name: 'rust', paint: '#A8583A' }, { name: 'forest green', paint: '#3F5545' }, { name: 'navy blue', paint: '#2F435C' }, { name: 'mustard yellow', paint: '#C4953A' }] },
  wood: { title: 'Wood', of: [{ name: 'pale birch', paint: ['#EAD6B2', '#D2B688'] }, { name: 'light oak', paint: ['#D9B98C', '#B98F5E'] }, { name: 'walnut', paint: ['#9C6A47', '#66422B'] }, { name: 'black', paint: ['#3A3632', '#24211F'] }] },
  accent: { title: 'Pillows and armchair', of: [{ name: 'moss green', paint: '#4A5043' }, { name: 'light blue', paint: '#8FB4CC' }, { name: 'burgundy red', paint: '#7C2A33' }, { name: 'mustard yellow', paint: '#C08A2E' }, { name: 'taupe', paint: '#B9B09E' }, { name: 'dusty pink', paint: '#C99A92' }, { name: 'black', paint: '#2A2724' }] },
};
export const PARTS = Object.keys(CHOICES) as Part[];
/** Any other color: a name and its hex, like `dark green #2F4A3A`. */
export function tint(v: unknown): { name: string; hex: string; text: string } | null {
  const m = typeof v === 'string' ? /^([a-z][a-z -]{0,29}?)[ ,(]+(#[0-9a-f]{6})\)?$/i.exec(v.trim()) : null, name = m?.[1]!.toLowerCase() ?? '', hex = m?.[2]!.toUpperCase() ?? '';
  return m ? { name, hex, text: `${name} ${hex}` } : null;
}
export const nameOf = (color: string) => tint(color)?.name ?? color;
/** The light and the dark of a wood grain around one color. */
export const grain = (hex: string): [string, string] => { const mix = (k: number) => `#${[1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`; return [mix(1.06), mix(.76)]; };
/** One of the choices by its name, any other color written as above, or null. */
export const colorFor = (part: Part, v: unknown): string | null => CHOICES[part].of.find(c => typeof v === 'string' && c.name === v.trim().toLowerCase())?.name ?? tint(v)?.text ?? null;
export function paintOf(part: Part, color: string | undefined): Paint | undefined {
  const own = tint(color);
  return own ? (part === 'wood' ? grain(own.hex) : own.hex) : CHOICES[part].of.find(c => c.name === color)?.paint;
}
/** The materials that change with these colors. */
export function paints(c: Colors): Paints {
  const wall = paintOf('wall', c.wall), fabric = paintOf('fabric', c.fabric), wood = paintOf('wood', c.wood), accent = paintOf('accent', c.accent);
  return { ...(wall && { wall }), ...(fabric && { fabric }), ...(wood && { wood }), ...(accent && { accent, fabric2: accent, throw: accent }) };
}
/** The material that has a piece's main color. */
const MAIN: Record<PieceKind, MaterialName | null> = { sofa: 'fabric', sectional: 'fabric', armchair: 'fabric2', coffee: 'wood', tv: 'wood', rug: 'rug', lamp: 'metal', table: 'wood', desk: 'wood', bed: 'wood', nightstand: 'wood', dresser: 'wood', bookcase: 'wood', sideboard: 'wood', plant: null };
/** Whether a piece has one main color to change. */
export const paintable = (p: Piece) => !p.own && MAIN[p.kind] !== null;
/** Paint for a piece with a color of its own. Wood keeps a grain. */
export function ownCoat(p: Piece): Paints { const t = tint(p.color), main = MAIN[p.kind]; return t && main ? { [main]: main === 'wood' ? grain(t.hex) : t.hex } : {}; }

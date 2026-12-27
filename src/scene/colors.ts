// Colors to pick for the room, on top of a style. Each has the name a shop would use, since the search asks for it.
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
export const paintOf = (part: Part, name: string | undefined) => CHOICES[part].of.find(c => c.name === name)?.paint;
/** The materials that change with these colors. */
export function paints(c: Colors): Paints {
  const wall = paintOf('wall', c.wall), fabric = paintOf('fabric', c.fabric), wood = paintOf('wood', c.wood), accent = paintOf('accent', c.accent);
  return { ...(wall && { wall }), ...(fabric && { fabric }), ...(wood && { wood }), ...(accent && { accent, fabric2: accent, throw: accent }) };
}

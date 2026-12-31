// A furnished apartment: the plan, the furniture, what hangs on the walls and which windows have curtains.
import { corner, cornerLayout } from '../../src/plan/examples.ts';
import { fittings, furnish } from './furnish.ts';
import { footprint, overlap, rectPolygon, turnedBox } from '../../src/plan/geometry.ts';
import type { Apartment, Placed } from '../../src/plan/types.ts';
import { build, type Part, type Picture } from '../../src/scene/apartment.ts';
import type { StyleId } from '../../src/scene/styles.ts';

export const STYLE_ORDER: StyleId[] = ['japandi', 'midcentury', 'scandinavian'];
export interface Home { apartment: Apartment; layout: Placed[]; pictures: Picture[]; curtains: number[] }
/** The example the app opens on. Its light is measured ahead of time. */
export const SHOWN: Home = { apartment: corner, layout: cornerLayout, pictures: [{ x: .7, y: 42, z: 62, turn: 90, w: 58, h: 36 }], curtains: [0, 1, 2] };
export const partsOf = (h: Home): Part[] => build(h.apartment, h.layout, h.pictures, h.curtains);

/** Furnishes an empty apartment, then hangs pictures and curtains where there's wall for them. */
export function decorate(empty: Apartment): Home {
  const apartment = { ...empty, fixed: empty.fixed.length ? empty.fixed : fittings(empty) }, layout = furnish(apartment), pictures: Picture[] = [];
  const holes = [...apartment.windows, ...apartment.openings, ...apartment.doors.map(d => d.gap)].map(rectPolygon);
  for (const [kind, w, h, y] of [['sofa', 58, 36, 42], ['bed', 40, 25, 54]] as const) for (const p of layout.filter(q => q.piece.kind === kind)) {
    const a = p.turn * Math.PI / 180, back = -p.piece.d / 2 + .7;
    if (!holes.some(q => overlap(q, turnedBox(p.x, p.y, w + 6, 20, p.turn, 0, -p.piece.d / 2)))) pictures.push({ x: p.x - back * Math.sin(a), z: p.y + back * Math.cos(a), y, turn: -p.turn, w, h });
  }
  const curtains = apartment.windows.flatMap((w, i) => {
    const near = { x: w.x - 24, y: w.y - 24, w: w.w + 48, h: w.h + 48 }, room = apartment.rooms.find(r => overlap(rectPolygon(r.rect), rectPolygon(near)));
    const busy = apartment.fixed.some(f => overlap(rectPolygon(f.rect), rectPolygon(near))) || layout.some(p => p.piece.h > 40 && p.piece.kind !== 'lamp' && p.piece.kind !== 'plant' && overlap(footprint(p), rectPolygon(near)));
    return room && ['living', 'bedroom'].includes(room.kind) && !busy ? [i] : [];
  });
  return { apartment, layout, pictures, curtains };
}

// A furnished room: the plan, the furniture, what hangs on the walls and which windows have curtains.
import { living, livingLayout } from '../plan/examples.ts';
import type { Apartment, Placed } from '../plan/types.ts';
import { build, type Part, type Picture } from './apartment.ts';
import type { StyleId } from './styles.ts';

export const STYLE_ORDER: StyleId[] = ['japandi', 'midcentury', 'scandinavian', 'coastal', 'mediterranean', 'boho', 'industrial', 'moody'];
export interface Home { apartment: Apartment; layout: (Placed | null)[]; pictures: Picture[]; curtains: number[] }
interface Furnished extends Home { layout: Placed[] }
/** The room the app opens on. Its light is measured ahead of time. */
export const SHOWN: Furnished = { apartment: living, layout: livingLayout, pictures: [{ x: .7, y: 42, z: 62, turn: 90, w: 58, h: 36 }], curtains: [0, 1] };
export const partsOf = (h: Home): Part[] => build(h.apartment, h.layout, h.pictures, h.curtains);

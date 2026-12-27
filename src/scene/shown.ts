// The furnished example the app opens on: which apartment, what hangs on the walls, and which windows have curtains.
import { corner, cornerLayout } from '../plan/examples.ts';
import { build, type Picture } from './apartment.ts';
import type { StyleId } from './styles.ts';

export const STYLE_ORDER: StyleId[] = ['japandi', 'midcentury', 'scandinavian'];
export const apartment = corner, layout = cornerLayout;
const pictures: Picture[] = [{ x: .7, y: 42, z: 62, turn: 90, w: 58, h: 36 }];
export const parts = () => build(apartment, layout, pictures, [0, 1, 2]);

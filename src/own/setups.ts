// Setups that are ready to add, like a coffee station: parts written down ahead and checked by eye, so adding one needs no Claude.
// Sizes are typical ones, estimates.
import type { PieceKind } from '../plan/types.ts';

/** One piece of a setup: a kind the room has, or parts of its own with a size. `off` is how far it stands from the first piece, along its back and to its front. */
interface Item { add?: string; own?: unknown; near?: string; width?: number; depth?: number; height?: number; off?: readonly [along: number, front: number] }
/** `instead` is the kind it takes the place of, where the room has one. */
export interface Setup { name: string; instead?: PieceKind; items: [Item, ...Item[]] }

const pc = { name: 'PC setup', like: 'desk', colors: { a: ['wood', 'theme'], b: ['metal', 'theme'], c: ['paint', '#15171A'], d: ['paint', '#E9E9E7'], e: ['fabric', 'theme'], f: ['screen', '#0C0D0E'] }, parts: [
  ['box', 'a', [0, 28.4, -9], [60, 1.2, 30]], ...[-27, 27].flatMap(x => [-22, 4].map(z => ['bar', 'b', [x, 0, z], [x, 28, z], 1.6])), ['bar', 'b', [-27, 27, -22], [27, 27, -22], 1.4],
  // two screens, the second turned to the chair
  ['box', 'c', [-4, 41, -17], [28, 16, 1.4]], ['box', 'f', [-4, 41, -16.2], [27, 15, .3]], ['bar', 'c', [-4, 29, -18.2], [-4, 41, -18.2], 1.6], ['box', 'c', [-4, 29.3, -17], [10, .6, 7]],
  ['box', 'c', [20, 39, -15], [19, 11, 1.2], [0, -24, 0]], ['box', 'f', [19.7, 39, -14.3], [18, 10, .3], [0, -24, 0]], ['bar', 'c', [20.4, 29, -16], [20.4, 39, -16], 1.4], ['box', 'c', [20, 29.3, -15], [8, .6, 6]],
  ['box', 'd', [-5, 29.5, -3], [17, .9, 5.4]], ['ball', 'd', [8, 29.6, -3], [2.6, 1.6, 4.2]], ['round', 'd', [-22, 31, -4], [3.2, 4, 3.2], 1.1],
  ['box', 'c', [21, 8.8, -12], [8, 17.6, 17]], ['box', 'f', [21, 9, -3.4], [6, 15, .3]], // the computer, under the desk
  // the chair
  ['soft', 'e', [0, 18, 13], [20, 4, 19]], ['soft', 'e', [0, 33, 21.5], [19, 24, 4], [8, 0, 0]], ['bar', 'c', [0, 16, 13], [0, 4, 13], 2], ['bar', 'c', [0, 16, 20], [0, 26, 22.6], 2],
  ...[[11, 13], [-11, 13], [6, 22.6], [-6, 22.6], [0, 3]].flatMap(([x, z]) => [['bar', 'c', [0, 4, 13], [x, 2, z], 1.4], ['ball', 'c', [x, 1.2, z], [2.4, 2.4, 2.4]]]),
  ...[-1, 1].flatMap(s => [['box', 'c', [s * 11, 25, 13], [2.4, 1, 11]], ['bar', 'c', [s * 11, 25, 13], [s * 9, 17, 13], 1]])] };
const coffee = { name: 'Coffee station', like: 'sideboard', colors: { a: ['wood', 'theme'], b: ['metal', '#C7CACB'], c: ['paint', '#222222'], d: ['paint', '#F2EEE6'], e: ['wood', '#5A3A25'], f: ['metal', 'theme'] }, parts: [
  ['box', 'a', [0, 20, 0], [40, 30, 17]], ['box', 'd', [0, 35.6, 0], [40, 1.2, 18]], ...[-17, 17].flatMap(x => [6, -6].map(z => ['bar', 'a', [x, 0, z], [x, 5, z], 1.6])),
  ...[-1, 1].flatMap(s => [['box', 'a', [s * 10, 20, 8.7], [19, 28, .6]], ['bar', 'f', [s * 2, 18, 9.3], [s * 2, 24, 9.3], .5]]),
  // the espresso machine, with a cup under it
  ['box', 'b', [-9, 38.2, -1], [12, 4, 13]], ['box', 'b', [-9, 43, -5], [12, 6, 5]], ['box', 'b', [-9, 48, -1.5], [12, 4.5, 12]], ['box', 'c', [-9, 40.4, 2], [10, .4, 6]], ['round', 'c', [-9, 45.2, 1.5], [2.8, 1.6, 2.8]], ['bar', 'c', [-9, 45.4, 1.5], [-9, 45, 8], 1.1], ['ball', 'c', [-13, 48.5, 4.8], [1.6, 1.6, 1.2]], ['bar', 'b', [-3.4, 48, 3], [-2.8, 42, 4.5], .4], ['round', 'd', [-9, 42, 2], [3, 3, 3], 1.15],
  // the grinder, two jars, and two mugs on a tray
  ['box', 'c', [3, 40.5, -2], [5.5, 9, 7]], ['round', 'c', [3, 47.4, -2], [4, 4.6, 4], 1.6], ['round', 'c', [3, 50, -2], [6.4, .6, 6.4]],
  ['round', 'd', [10, 39.2, -4], [4.6, 6, 4.6]], ['round', 'e', [10, 42.5, -4], [4.8, .8, 4.8]], ['round', 'd', [16, 38.4, -4], [4.6, 4.4, 4.6]], ['round', 'e', [16, 40.9, -4], [4.8, .8, 4.8]],
  ['box', 'e', [12, 36.5, 4], [12, .7, 7]], ...[9.5, 14.5].flatMap(x => [['round', 'd', [x, 38.6, 4], [3.2, 3.6, 3.2], 1.1], ['arc', 'd', [x + 2.1, 4], 1, .4, 0, 180, 37.6, 39.4]]),
  ...[-18.5, 18.5].map(x => ['bar', 'a', [x, 36, -8], [x, 54, -8], 1]), ['box', 'a', [0, 53.5, -6], [40, 1, 6]]] };
const bottle = (color: string, x: number, y: number, z: number, h: number, cap = color) => [['round', color, [x, y + h * .3, z], [3.2, h * .6, 3.2]], ['round', color, [x, y + h * .7, z], [3.2, h * .2, 3.2], .4], ['round', cap, [x, y + h * .9, z], [1.3, h * .2, 1.3]]];
const bar = { name: 'Bar cart', like: 'sideboard', colors: { a: ['metal', 'theme'], b: ['wood', 'theme'], c: ['paint', '#2C4A36'], d: ['paint', '#7A3B1D'], e: ['paint', '#E8EEF0'], f: ['paint', '#1E1E1E'] }, parts: [
  ...[-15, 15].flatMap(x => [...[-7.5, 7.5].flatMap(z => [['bar', 'a', [x, 4, z], [x, 33, z], .9], ['outline', 'f', 'side', Array.from({ length: 12 }, (_, i) => [z + 2 * Math.cos(i * Math.PI / 6), 2 + 2 * Math.sin(i * Math.PI / 6)]), x - .6, x + .6], ['bar', 'a', [x, 2, z], [x, 4.4, z], .8]]), ['bar', 'a', [x, 33, -7.5], [x, 33, 7.5], .9]]),
  ['box', 'b', [0, 9, 0], [30, .8, 15]], ['box', 'b', [0, 28, 0], [30, .8, 15]], ...[12, 31].flatMap(y => [-7.5, 7.5].map(z => ['bar', 'a', [-15, y, z], [15, y, z], .6])),
  ...bottle('c', -11, 28.4, -3, 13), ...bottle('d', -6.5, 28.4, -3.5, 11.5, 'f'), ...bottle('e', -2, 28.4, -3, 12, 'f'), ['round', 'a', [5, 31.4, -2], [5, 6, 5], 1.3],
  ...[[10.5, -3], [11, 3]].flatMap(([x, z]) => [['round', 'e', [x, 28.6, z], [2.6, .4, 2.6]], ['round', 'e', [x, 30.3, z], [.5, 3, .5]], ['round', 'e', [x, 33.6, z], [2, 4, 2], 1.5]]),
  ...bottle('c', -10, 9.4, 0, 12), ...bottle('d', -5, 9.4, 0, 12), ['box', 'd', [6, 10.4, 0], [9, 2, 6.5]], ['box', 'c', [6, 12.2, 0], [8.4, 1.6, 6]]] };
const books = { name: 'Side table', like: 'nightstand', colors: { b: ['wood', 'theme'], e: ['paint', '#8A4B32'], f: ['paint', '#E6DCC8'], g: ['paint', '#39485A'] }, parts: [
  ['round', 'b', [0, 21.5, 0], [16, 1, 16]], ['bar', 'b', [0, .5, 0], [0, 21, 0], 1.6], ['round', 'b', [0, .5, 0], [11, 1, 11]], ['box', 'e', [-2, 22.6, -1], [8, 1.2, 6], [0, 12, 0]], ['box', 'f', [-2, 23.7, -1], [7.4, 1, 5.6], [0, -6, 0]], ['box', 'g', [-2, 24.7, -1], [7, 1, 5.2], [0, 20, 0]], ['round', 'f', [4.6, 23.7, 2.6], [3, 3.4, 3], 1.1]] };

export const SETUPS: Setup[] = [
  { name: 'PC setup', instead: 'desk', items: [{ own: pc, width: 60, depth: 49, height: 49 }] },
  { name: 'Coffee station', items: [{ own: coffee, width: 40, depth: 18.6, height: 54 }] },
  { name: 'Bar cart', items: [{ own: bar, width: 31.2, depth: 19, height: 41.4 }] },
  { name: 'Reading nook', items: [{ add: 'armchair', near: 'top window' }, { // shortcut: that window is this room's, so pick one by its light once rooms differ
    add: 'floor lamp', off: [-25, -10] }, { own: books, width: 16, depth: 16, height: 25.2, off: [26, 0] }] },
];

// Puts the room and the furniture together, as a few merged meshes that the app draws and the light bake measures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Apartment, Placed } from '../plan/types.ts';
import { furniture } from './furniture.ts';
import { dressed, outdoors, picture, shell } from './shell.ts';
import type { MaterialName } from './styles.ts';

/** One mesh: everything with the same material in one piece of furniture, or in the room when `piece` is null. */
export interface Part { piece: number | null; material: MaterialName; geometry: THREE.BufferGeometry }
export interface Picture { x: number; y: number; z: number; turn: number; w: number; h: number }

function flatten(root: THREE.Object3D, piece: number | null): Part[] {
  const by = new Map<MaterialName, THREE.BufferGeometry[]>();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const name = (o.material as THREE.Material).name as MaterialName, g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    by.set(name, [...(by.get(name) ?? []), g]);
  });
  return [...by].map(([material, list]) => ({ piece, material, geometry: mergeGeometries(list)! }));
}
/** One piece on its own, in the middle of nothing. */
export const alone = (piece: Placed['piece']): Part[] => flatten(furniture(piece), 0);
/** `placed` has null where a piece was taken out, so the others keep their number. */
export function build(a: Apartment, placed: (Placed | null)[], pictures: Picture[] = [], curtains: number[] = []): Part[] {
  const room = shell(a);
  for (const p of pictures) { const f = picture(p.w, p.h); f.position.set(p.x, p.y, p.z); f.rotation.y = p.turn * Math.PI / 180; room.add(f); }
  for (const i of curtains) room.add(...dressed(a.windows[i]!, outdoors(a, a.windows[i]!)));
  return [...flatten(room, null), ...placed.flatMap((p, i) => {
    if (!p) return [];
    const g = furniture(p.piece);
    g.position.set(p.x, 0, p.y); g.rotation.y = -p.turn * Math.PI / 180;
    return flatten(g, i);
  })];
}

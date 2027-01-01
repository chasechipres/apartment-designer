// Everything the page needs is inside the page: a Claude page can't load files from other sites.
import * as THREE from 'three/webgpu';
import light from '../../assets/light.json' with { type: 'json' };
import arches from '../../assets/arches.webp?inline';
import floor from '../../assets/floor.webp?inline';
import grid from '../../assets/grid.webp?inline';
import ink from '../../assets/ink.webp?inline';
import linen from '../../assets/linen.webp?inline';
import moon from '../../assets/moon.webp?inline';
import outside from '../../assets/outside.webp?inline';
import pile from '../../assets/pile.webp?inline';
import plaster from '../../assets/plaster.webp?inline';
import shapes from '../../assets/shapes.webp?inline';
import sky from '../../assets/sky.webp?inline';
import suns from '../../assets/suns.webp?inline';
import waves from '../../assets/waves.webp?inline';
import wood from '../../assets/wood.webp?inline';
import type { StyleId } from '../scene/styles.ts';
import type { TextureName, Textures } from './materials.ts';

const bytes = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
export const corners = light.corners;
export const packed = () => Object.fromEntries(Object.entries(light.styles).map(([k, v]) => [k, bytes(v)])) as Record<StyleId, Uint8Array>;

export async function loadTextures(): Promise<Textures> {
  const files: Record<TextureName, string> = { arches, floor, grid, ink, linen, moon, outside, pile, plaster, shapes, sky, suns, waves, wood }, colored = new Set<string>(['arches', 'grid', 'ink', 'moon', 'shapes', 'sky', 'suns', 'waves', 'outside']);
  const all = await Promise.all(Object.entries(files).map(async ([name, url]) => {
    const image = await createImageBitmap(new Blob([bytes(url.slice(url.indexOf(',') + 1))], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(image);
    t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.colorSpace = colored.has(name) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = colored.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.needsUpdate = true;
    return [name, t] as const;
  }));
  return Object.fromEntries(all) as Textures;
}

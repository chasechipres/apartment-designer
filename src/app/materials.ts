// What every surface looks like. The soft light is in the corners already, so a pixel only adds the sun and one reflection of the room.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, isolate, luminance, max, min, mix, normalMap, normalWorld, pmremTexture, positionWorld, reflect, roughness, step, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { LANTERN } from '../light/bake.ts';
import { STYLES, type MaterialName, type StyleId } from '../scene/styles.ts';

export type TextureName = 'wood' | 'floor' | 'linen' | 'pile' | 'plaster' | 'ink' | 'shapes' | 'sky' | 'outside';
export type Textures = Record<TextureName, THREE.Texture>;
interface Look { rough: number; metal?: number; of?: TextureName; bump?: number; swing?: number; double?: boolean }
/** `swing` is how much the weave lightens and darkens the color. Picked by eye against the still pictures. */
const LOOKS: Record<MaterialName, Look> = {
  wood: { rough: .5, of: 'wood', bump: .5 }, floor: { rough: .4, of: 'floor', bump: .55 }, wall: { rough: .93, of: 'plaster', bump: .07, swing: .04 }, ceiling: { rough: .95 }, trim: { rough: .5 },
  fabric: { rough: .95, of: 'linen', bump: .9, swing: .5 }, fabric2: { rough: .95, of: 'linen', bump: .9, swing: .5 }, accent: { rough: .95, of: 'linen', bump: .8, swing: .45 }, throw: { rough: .97, of: 'linen', bump: 1, swing: .5, double: true },
  rug: { rough: 1, of: 'pile', bump: 1.1, swing: .8 }, sheet: { rough: .95, of: 'linen', bump: .4, swing: .16 }, duvet: { rough: .95, of: 'linen', bump: .6, swing: .3 }, curtain: { rough: .97, of: 'linen', bump: .5, swing: .3, double: true },
  ceramic: { rough: .42 }, dark: { rough: .5 }, metal: { rough: .42, metal: .4 }, leaf: { rough: .5, double: true }, stem: { rough: .8 }, soil: { rough: 1 }, paper: { rough: .8 }, screen: { rough: .14 }, lantern: { rough: .9 },
  counter: { rough: .28 }, steel: { rough: .32, metal: .8 }, white: { rough: .25 }, tile: { rough: .32 }, art: { rough: .6 }, book0: { rough: .75 }, book1: { rough: .75 }, book2: { rough: .75 }, book3: { rough: .75 },
};

/** The room as one point in it sees it, shifted so a reflection lines up with the walls. */
class RoomReflection extends THREE.LightingNode {
  private readonly room: THREE.Texture; private readonly at: ReturnType<typeof uniform<'vec3', THREE.Vector3>>; private readonly low: THREE.Vector3; private readonly high: THREE.Vector3;
  constructor(room: THREE.Texture, at: THREE.Vector3, low: THREE.Vector3, high: THREE.Vector3) { super(); this.room = room; this.at = uniform(at); this.low = low; this.high = high; }
  override setup(builder: THREE.NodeBuilder): null {
    const low = vec3(this.low.x, this.low.y, this.low.z), high = vec3(this.high.x, this.high.y, this.high.z), ray = reflect(positionWorld.sub(cameraPosition).normalize(), normalWorld).normalize();
    const far = max(high.sub(positionWorld).div(ray), low.sub(positionWorld).div(ray)), hit = min(min(far.x, far.y), far.z), here = step(low, positionWorld).mul(step(positionWorld, high)), inside = here.x.mul(here.y).mul(here.z);
    const seen = mix(ray, positionWorld.add(ray.mul(hit)).sub(this.at), inside);
    // little soft light on a spot means it's tucked away, and then it sees less of the room too
    const open = luminance(attribute<'vec3'>('light', 'vec3')).mul(1.6).clamp(0, 1).sqrt();
    const context = builder.context as unknown as { radiance: { addAssign(n: unknown): void } };
    context.radiance.addAssign(isolate(pmremTexture(this.room, seen, roughness).rgb.mul(open)));
    return null;
  }
}

/** Colors that replace the style's, for one piece. */
export type Coat = Partial<Record<MaterialName, string | [light: string, dark: string]>>;
export function makeMaterials(textures: Textures, room: THREE.Texture, at: THREE.Vector3, low: THREE.Vector3, high: THREE.Vector3) {
  const reflection = new RoomReflection(room, at, low, high), paints = new Map<MaterialName, { light: { value: THREE.Color }; dark: { value: THREE.Color } }>(), made = new Map<MaterialName, THREE.MeshStandardNodeMaterial>();
  let now: StyleId = 'japandi';
  const art = texture(textures.ink, uv());
  const make = (name: MaterialName) => {
    const look = LOOKS[name], m = new THREE.MeshStandardNodeMaterial({ roughness: look.rough, metalness: look.metal ?? 0, side: look.double ? THREE.DoubleSide : THREE.FrontSide }), light = uniform(new THREE.Color()), dark = uniform(new THREE.Color());
    m.name = name; m.shadowSide = THREE.DoubleSide;
    m.lightMapNode = attribute<'vec3'>('light', 'vec3') as never;
    m.setupEnvironment = () => reflection as never;
    if (look.of) {
      const t = texture(textures[look.of], uv());
      m.colorNode = look.swing ? light.mul(float(1).add(t.r.sub(.5).mul(look.swing))) : mix(dark, light, t.r);
      if (!look.swing) m.roughnessNode = float(look.rough + .1).sub(t.r.mul(.12));
      m.normalNode = normalMap(vec3(t.g, t.b, 1), vec2(look.bump ?? 1));
    } else m.colorNode = name === 'art' ? art.rgb : light;
    if (name === 'lantern') m.emissiveNode = vec3(...LANTERN);
    return { m, light, dark };
  };
  for (const name of Object.keys(LOOKS) as MaterialName[]) { const { m, light, dark } = make(name); paints.set(name, { light, dark }); made.set(name, m); }
  return {
    get: (name: MaterialName) => made.get(name)!,
    /** Materials of its own for one piece, in the current style but for its `coat`. */
    coat(c: Coat) {
      const own = new Map<MaterialName, THREE.Material>();
      return (name: MaterialName): THREE.Material => {
        const paint = c[name];
        if (!paint) return made.get(name)!;
        if (!own.has(name)) { const { m, light, dark } = make(name); light.value.set(typeof paint === 'string' ? paint : paint[0]); dark.value.set(typeof paint === 'string' ? paint : paint[1]); own.set(name, m); }
        return own.get(name)!;
      };
    },
    get now() { return now; },
    style(id: StyleId) {
      now = id;
      const s = STYLES[id];
      for (const [name, p] of paints) { const c = s.paint[name]; p.light.value.set(typeof c === 'string' ? c : c[0]); p.dark.value.set(typeof c === 'string' ? c : c[1]); }
      art.value = textures[s.art as TextureName];
    },
  };
}

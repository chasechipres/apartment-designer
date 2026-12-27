// Draws the room. While you move it keeps up with the screen. When you stop, it adds up many slightly different frames, for clean edges and soft shadows.
import * as THREE from 'three/webgpu';
import { float, mix, renderOutput, screenUV, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { AFTERNOON } from '../light/bake.ts';
import type { Part } from '../scene/apartment.ts';
import { CEILING, blocks } from '../scene/shell.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';
import type { Apartment } from '../plan/types.ts';
import { makeMaterials, type Coat, type Textures } from './materials.ts';

const STILL_FRAMES = 48, EXPOSURE = 4.4, USUAL = .21, WHITE_BALANCE = [.965, 1, 1.075] as const; // by eye, against the still pictures. USUAL is the soft light in a room that needs just EXPOSURE
const SUN_SIZE = .007; // the radius the sun is spread over, in radians. The real one is .0047: a little softer looks right indoors
export interface Quality { kind: 'WebGPU' | 'WebGL'; width: number; height: number; fps: number }

export class View {
  readonly camera = new THREE.PerspectiveCamera(56, 1, 2, 3000); readonly pieces: THREE.Mesh[] = [];
  onFrame: (() => void) | undefined;
  private readonly seams = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); // about as bright as the walls, for the hairlines between grids
  private readonly apartment: Apartment;
  private readonly renderer: THREE.WebGPURenderer; private readonly scene = new THREE.Scene(); private readonly sun = new THREE.DirectionalLight();
  private readonly parts: { mesh: THREE.Mesh; piece: number | null }[] = [];
  private readonly materials: ReturnType<typeof makeMaterials>; private readonly probe: THREE.CubeCamera; private readonly pmrem: THREE.PMREMGenerator; private readonly room: THREE.CubeRenderTarget;
  private readonly fast: THREE.RenderTarget; private readonly fine: THREE.RenderTarget; private readonly sums: [THREE.RenderTarget, THREE.RenderTarget]; private readonly mask: THREE.RenderTarget;
  private readonly mix: { quad: THREE.QuadMesh; before: { value: THREE.Texture }; share: { value: number } }; private readonly show: { quad: THREE.QuadMesh; image: { value: THREE.Texture }; pixel: { value: THREE.Vector2 }; line: { value: number }; exposure: { value: number } };
  private readonly center: THREE.Vector3; private readonly toSun = new THREE.Vector3(...AFTERNOON.from).normalize(); private readonly side: THREE.Vector3; private readonly over: THREE.Vector3;
  private width = 1; private height = 1; private ratio = 1; private lively = 1; private still = 0; private moved = 0; private stale = true; private picked: number | null = null; private times: number[] = []; private last = 0; private speed = 0;

  /** Starts the renderer: WebGPU where the browser has it, WebGL otherwise. */
  static async open(canvas: HTMLCanvasElement, apartment: Apartment, parts: Part[], textures: Textures, forceWebGL = false): Promise<View> {
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL, powerPreference: 'high-performance' });
    try { await renderer.init(); } catch (e) { throw document.createElement('canvas').getContext('webgl2') ? e : new Error('It needs 3D graphics, which are off or missing here. Try another browser, or turn on graphics acceleration in this one.'); }
    return new View(renderer, apartment, parts, textures);
  }

  private constructor(renderer: THREE.WebGPURenderer, apartment: Apartment, parts: Part[], textures: Textures) {
    this.renderer = renderer; this.apartment = apartment;
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass does both
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

    // the reflection is taken from the middle of the first room, at sitting height
    const main = apartment.rooms[0]!.rect, at = new THREE.Vector3(main.x + main.w * .52, 52, main.y + main.h * .36);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.room = this.pmrem.fromScene(new THREE.Scene()) as unknown as THREE.CubeRenderTarget;
    this.materials = makeMaterials(textures, this.room.texture, at, new THREE.Vector3(main.x, 0, main.y), new THREE.Vector3(main.x + main.w, CEILING, main.y + main.h));
    this.probe = new THREE.CubeCamera(2, 3000, new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
    this.probe.position.copy(at); this.scene.add(this.probe);

    this.add(parts, n => this.materials.get(n));
    for (const g of blocks(apartment)) { const mesh = new THREE.Mesh(g, this.seams); mesh.castShadow = true; mesh.frustumCulled = false; this.scene.add(mesh); }
    // the view outside, all the way round
    this.center = new THREE.Vector3(apartment.width / 2, CEILING / 2, apartment.depth / 2);
    const outside = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }), view = texture(textures.outside);
    outside.colorNode = view.rgb.mul(1.25);
    const around = new THREE.Mesh(new THREE.CylinderGeometry(1100, 1100, 1700, 64, 1, true), outside);
    around.position.set(this.center.x, 330, this.center.z); this.scene.add(around);

    this.side = new THREE.Vector3(0, 1, 0).cross(this.toSun).normalize(); this.over = this.toSun.clone().cross(this.side);
    const top = Math.max(...AFTERNOON.sun), [r, g, b] = AFTERNOON.sun;
    this.sun.color.setRGB(r / top, g / top, b / top); this.sun.intensity = top; this.sun.castShadow = true;
    this.sun.target.position.copy(this.center); this.scene.add(this.sun, this.sun.target);
    const cam = this.sun.shadow.camera, half = { x: 0, y: 0, z: 0 };
    for (const x of [0, apartment.width]) for (const y of [0, CEILING]) for (const z of [0, apartment.depth]) {
      const p = new THREE.Vector3(x, y, z).sub(this.center);
      half.x = Math.max(half.x, Math.abs(p.dot(this.side)) + 12); half.y = Math.max(half.y, Math.abs(p.dot(this.over)) + 12); half.z = Math.max(half.z, Math.abs(p.dot(this.toSun)) + 20);
    }
    Object.assign(cam, { left: -half.x, right: half.x, top: half.y, bottom: -half.y, near: 1000 - half.z, far: 1000 + half.z });
    const small = Math.min(screen.width, screen.height) < 600;
    this.sun.shadow.mapSize.setScalar(small ? 2048 : 4096); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .25; this.sun.shadow.radius = 1.5; this.sun.shadow.autoUpdate = false;
    this.aim(0, 0);

    const target = (samples: number, type: THREE.TextureDataType = THREE.HalfFloatType, depth = true) => new THREE.RenderTarget(1, 1, { type, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.fast = target(4); this.fine = target(0); this.sums = [target(0, THREE.HalfFloatType, false), target(0, THREE.HalfFloatType, false)]; this.mask = target(4, THREE.UnsignedByteType);
    const quad = (node: unknown) => { const m = new THREE.NodeMaterial(); m.fragmentNode = node as never; m.depthTest = m.depthWrite = false; return new THREE.QuadMesh(m); };
    const before = texture(this.sums[0].texture, screenUV), share = uniform(1);
    this.mix = { quad: quad(vec4(mix(before.rgb, texture(this.fine.texture, screenUV).rgb, share), 1)), before, share };
    const image = texture(this.fast.texture, screenUV), pixel = uniform(new THREE.Vector2()), line = uniform(0), exposure = uniform(EXPOSURE);
    const done = renderOutput(vec4(image.rgb.mul(vec3(...WHITE_BALANCE)).mul(exposure), 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb;
    const crisp = mix(done, done.mul(done).mul(float(3).sub(done.mul(2))), .42); // AgX is flat on its own
    // a line around the picked piece: outside its shape, but close to it
    const mask = texture(this.mask.texture), ring = Array.from({ length: 12 }, (_, i) => mask.sample(screenUV.add(vec2(Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)).mul(pixel))).r).reduce((a, x) => a.max(x) as typeof a);
    this.show = { quad: quad(vec4(mix(crisp, vec3(1), ring.mul(float(1).sub(mask.sample(screenUV).r)).mul(line)), 1)), image, pixel, line, exposure };
  }

  private add(parts: Part[], paint: (name: Part['material']) => THREE.Material) {
    for (const p of parts) {
      const mesh = new THREE.Mesh(p.geometry, paint(p.material));
      p.geometry.setAttribute('light', new THREE.BufferAttribute(new Float32Array(p.geometry.getAttribute('position').count * 3), 3));
      mesh.name = p.material; mesh.castShadow = p.material !== 'lantern'; mesh.receiveShadow = true; mesh.userData.piece = p.piece; mesh.matrixAutoUpdate = false;
      this.scene.add(mesh); this.parts.push({ mesh, piece: p.piece }); this.pieces.push(mesh);
    }
  }
  /** Takes a piece out and puts these parts in its place, in their own colors. */
  swap(piece: number, parts: Part[], coat: Coat) {
    for (const p of this.parts.filter(q => q.piece === piece)) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); this.parts.splice(this.parts.indexOf(p), 1); this.pieces.splice(this.pieces.indexOf(p.mesh), 1); }
    this.add(parts, this.materials.coat(coat));
    this.stale = true; this.rested = true; this.touch();
  }
  /** The soft light, for each mesh of each piece in the order it was built. */
  shine(light: (piece: number | null, material: string) => Float32Array) {
    for (const p of this.parts) { const a = p.mesh.geometry.getAttribute('light') as THREE.BufferAttribute; (a.array as Float32Array).set(light(p.piece, p.mesh.name)); a.needsUpdate = true; }
    // eyes get used to a darker room, so each room gets its own exposure, from the soft light on its walls
    for (const [i, r] of this.apartment.rooms.entries()) {
      let sum = 0, n = 0;
      for (const p of this.parts) if (p.piece === null && p.mesh.name === 'wall') {
        const at = p.mesh.geometry.getAttribute('position'), light = p.mesh.geometry.getAttribute('light');
        for (let v = 0; v < at.count; v++) if (at.getX(v) >= r.rect.x && at.getX(v) <= r.rect.x + r.rect.w && at.getZ(v) >= r.rect.y && at.getZ(v) <= r.rect.y + r.rect.h) { sum += light.getX(v) * .21 + light.getY(v) * .72 + light.getZ(v) * .07; n++; }
      }
      this.needs[i] = EXPOSURE * Math.min(2.6, Math.max(.8, (USUAL / Math.max(.01, sum / Math.max(1, n))) ** .75));
    }
    this.stale = true; this.adapt(1); this.touch();
  }
  private aim(x: number, y: number) {
    this.sun.position.copy(this.center).addScaledVector(this.toSun, 1000).addScaledVector(this.side, x * SUN_SIZE * 1000).addScaledVector(this.over, y * SUN_SIZE * 1000);
    this.sun.shadow.needsUpdate = true;
  }
  style(id: StyleId, instead: Coat = {}) {
    this.materials.style(id, instead);
    const wall = instead.wall ?? STYLES[id].paint.wall, of = (c: string) => new THREE.Color(c), now = of(typeof wall === 'string' ? wall : wall[1]), usual = of('#ECE7DD'), seam = of('#3A352C');
    this.seams.color.setRGB(seam.r * now.r / usual.r, seam.g * now.g / usual.g, seam.b * now.b / usual.b); // that dark one was picked for this light wall
    this.stale = true; this.touch();
  }
  private readonly needs: number[] = [];
  /** Moves the exposure toward what this room needs. Says whether it's still on its way. */
  private adapt(share: number): boolean {
    const { x, z } = this.camera.position, i = this.apartment.rooms.findIndex(({ rect: r }) => x >= r.x && x <= r.x + r.w && z >= r.y && z <= r.y + r.h), now = this.show.exposure.value, want = this.needs[i] ?? now;
    this.show.exposure.value = Math.abs(want / now - 1) < .004 ? want : now + (want - now) * share;
    return this.show.exposure.value !== want;
  }
  /** The share of the picture's height that a panel covers at the bottom. The room moves up to stay in the open part. */
  covered = 0; private lift = 0;
  private rise(share: number): boolean { const want = this.covered / 2; if (this.lift === want) return false; this.lift = Math.abs(want - this.lift) < .001 ? want : this.lift + (want - this.lift) * share; return true; }
  /** Points the camera for a frame, off by a part of a dot. Taps have to use it too. */
  frameUp(x = 0, y = 0) { const { width: w, height: h } = this.fine; if (x || y || this.lift) this.camera.setViewOffset(w, h, x, y + this.lift * h, w, h); else this.camera.clearViewOffset(); }
  pick(piece: number | null) { this.picked = piece; this.drawMask(); this.touch(); }
  touch() { this.moved = performance.now(); this.still = 0; }
  resize(width: number, height: number) {
    this.width = width; this.height = height; this.ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(9e6 / (width * height))); // 9 million dots at most, over 4K
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(width, height, false);
    const w = Math.round(width * this.ratio), h = Math.round(height * this.ratio);
    for (const t of [this.fine, ...this.sums, this.mask]) t.setSize(w, h);
    this.show.pixel.value.set(2.2 * this.ratio / w, 2.2 * this.ratio / h);
    const aspect = width / height; // a tall screen sees at least 44 degrees across
    this.camera.aspect = aspect; this.camera.fov = Math.max(56, 2 * Math.atan(Math.tan(22 * Math.PI / 180) / aspect) * 180 / Math.PI); this.camera.updateProjectionMatrix();
    this.pace(this.lively); this.touch();
  }
  private pace(share: number) { this.lively = share; this.fast.setSize(Math.round(this.width * this.ratio * share), Math.round(this.height * this.ratio * share)); }
  get quality(): Quality { const { width, height } = this.sums[0]; return { kind: (this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL', width, height, fps: this.speed }; }
  get settled() { return this.still >= STILL_FRAMES; }

  private draw(to: THREE.RenderTarget | null, what: THREE.Scene | THREE.QuadMesh) {
    this.renderer.setRenderTarget(to);
    if (what instanceof THREE.QuadMesh) what.render(this.renderer); else this.renderer.render(what, this.camera);
  }
  private capture() { // twice, so the second one sees reflections in the first
    this.stale = false;
    for (let i = 0; i < 2; i++) { this.probe.update(this.renderer as never, this.scene); this.pmrem.fromCubemap(this.probe.renderTarget.texture as never, this.room as never); }
  }
  private drawMask() {
    this.show.line.value = this.picked === null ? 0 : 1;
    if (this.picked === null) return;
    const all = this.scene.children, seen = all.map(o => o.visible), background = this.scene.background;
    for (const o of all) o.visible = o.userData.piece === this.picked;
    this.scene.background = null; this.scene.overrideMaterial = WHITE;
    this.renderer.setClearColor(0, 1); this.draw(this.mask, this.scene);
    this.scene.overrideMaterial = null; this.scene.background = background; all.forEach((o, i) => { o.visible = seen[i]!; });
  }

  /** One frame. Does nothing once the picture has settled. */
  frame(now: number, moving: boolean) {
    const rising = this.rise(CALM ? 1 : .2);
    if (this.adapt(.06) || rising || moving) this.touch();
    if (this.stale) this.capture();
    const quiet = now - this.moved > 140;
    if (!quiet) {
      if (this.last && now - this.last < 250) this.measure(now - this.last);
      this.last = now;
      if (this.still) this.still = 0;
      this.frameUp(); this.aim(0, 0); this.sun.shadow.needsUpdate = this.rested; this.rested = false;
      this.draw(this.fast, this.scene); this.drawMask(); this.show.image.value = this.fast.texture; this.draw(this.paper, this.show.quad); this.onFrame?.();
      return;
    }
    this.last = 0;
    if (this.settled) return;
    const n = this.still++, [a, b] = this.sums;
    // evenly spread offsets: a Halton pair for the pixel, a spiral for the sun
    this.frameUp(halton(n + 1, 2) - .5, halton(n + 1, 3) - .5);
    const r = Math.sqrt((n * .618034 + .31) % 1), t = n * 2.399963;
    this.aim(r * Math.cos(t), r * Math.sin(t)); this.rested = true;
    this.draw(this.fine, this.scene);
    this.mix.before.value = a.texture; this.mix.share.value = 1 / (n + 1); this.draw(b, this.mix.quad); this.sums.reverse();
    if (n === 0) this.drawMask();
    if (n >= 5) { this.show.image.value = this.sums[0].texture; this.draw(this.paper, this.show.quad); }
    this.onFrame?.();
  }
  private readonly tile = new THREE.RenderTarget(384, 288, { type: THREE.HalfFloatType, samples: 4 }); private readonly print = new THREE.RenderTarget(384, 288, { depthBuffer: false }); // a row is a multiple of 256 bytes, as WebGPU wants
  /** A small picture of one piece on its own, drawn from its size and color. */
  async sketch(parts: Part[], coat: Coat): Promise<string> {
    const scene = new THREE.Scene(), box = new THREE.Box3(), paint = this.materials.coat(coat), { width, height } = this.tile, lamp = new THREE.Vector3(.5, .8, .65).normalize(), n = new THREE.Vector3();
    for (const p of parts) {
      const normal = p.geometry.getAttribute('normal'), light = new Float32Array(normal.count * 3);
      for (let v = 0; v < normal.count; v++) { n.fromBufferAttribute(normal, v); const l = .27 + .17 * n.y + .62 * Math.max(0, n.dot(lamp)); light.set([l * 1.08, l, l * .86], v * 3); }
      p.geometry.setAttribute('light', new THREE.BufferAttribute(light, 3)); p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!);
      scene.add(new THREE.Mesh(p.geometry, paint(p.material)));
    }
    scene.background = new THREE.Color(.27, .235, .185);
    const middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), flat = size.y < 2, camera = new THREE.PerspectiveCamera(26, width / height, 5, 2000);
    const ground = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), shade = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.35, size.z * 1.5).rotateX(-Math.PI / 2), ground); // it stands on something
    ground.colorNode = vec3(0); ground.opacityNode = smoothstep(.5, .12, uv().sub(.5).length()).mul(flat ? 0 : .38); shade.position.set(middle.x, box.min.y - .1, middle.z); scene.add(shade);
    // as near as it can be with all of it in the picture
    const back = new THREE.Vector3(...(flat ? [.25, 1, .75] : [.55, .42, 1]) as [number, number, number]).normalize(), right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right), tall = Math.tan(13 * Math.PI / 180) * .84;
    let away = 0;
    for (let i = 0; i < 8; i++) { n.set(i & 1 ? .5 : -.5, i & 2 ? .5 : -.5, i & 4 ? .5 : -.5).multiply(size); away = Math.max(away, n.dot(back) + Math.max(Math.abs(n.dot(up)) / tall, Math.abs(n.dot(right)) / tall / camera.aspect)); }
    camera.position.copy(middle).addScaledVector(back, away); camera.lookAt(middle); camera.updateMatrixWorld();
    const { image, line, exposure } = this.show, was = [image.value, line.value, exposure.value] as const;
    this.renderer.setRenderTarget(this.tile); this.renderer.render(scene, camera);
    image.value = this.tile.texture; line.value = 0; exposure.value = 2.6;
    this.draw(this.print, this.show.quad);
    [image.value, line.value, exposure.value] = was; this.renderer.setRenderTarget(null);
    const data = await this.renderer.readRenderTargetPixelsAsync(this.print, 0, 0, width, height) as Uint8Array, canvas = document.createElement('canvas'), upside = this.quality.kind === 'WebGL', out = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) out.set(data.subarray(y * width * 4, (y + 1) * width * 4), (upside ? height - 1 - y : y) * width * 4); // WebGL starts at the bottom
    for (const p of parts) p.geometry.dispose();
    shade.geometry.dispose(); ground.dispose();
    canvas.width = width; canvas.height = height; canvas.getContext('2d')!.putImageData(new ImageData(out, width, height), 0, 0);
    return canvas.toDataURL('image/jpeg', .86);
  }
  private rested = true;
  private paper: THREE.RenderTarget | null = null;
  /** Draws onto a picture instead of the screen, for a browser with no screen. `picture` reads it. */
  offscreen() { this.paper = new THREE.RenderTarget(this.fine.width, this.fine.height, { depthBuffer: false }); this.touch(); }
  async picture() { const { width, height } = this.paper!; return { width, height, data: await this.renderer.readRenderTargetPixelsAsync(this.paper!, 0, 0, width, height) }; }
  private measure(ms: number) { // keep it smooth: fewer dots while moving if frames are slow, more again if there's room
    this.times.push(ms);
    if (this.times.length < 20) return;
    const middle = this.times.sort((x, y) => x - y)[10]!;
    this.times = []; this.speed = Math.round(1000 / middle);
    if (middle > 21 && this.lively > .4) this.pace(Math.max(.4, this.lively * .82)); else if (middle < 12 && this.lively < 1) this.pace(Math.min(1, this.lively * 1.15));
  }
}
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
function halton(i: number, base: number): number { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; }

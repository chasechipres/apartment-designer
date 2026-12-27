import * as THREE from 'three/webgpu';
import { cornersOf } from '../light/bake.ts';
import { feetAndInches } from '../plan/scale.ts';
import { Floor } from '../plan/path.ts';
import { STYLE_ORDER, apartment, layout, parts } from '../scene/shown.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';
import { corners, loadTextures, packed } from './assets.ts';
import { Shop } from './shop.ts';
import { View } from './view.ts';
import { Walk } from './walk.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('room'), status = $('status'), hint = $('hint'), card = $('piece'), options = new URLSearchParams(location.search);
$('build').textContent = __BUILD__;

async function start() {
  const scene = parts();
  if (cornersOf(scene) !== corners) throw new Error('The measured light belongs to an older room. Run npm run bake.');
  const view = await View.open(canvas, apartment, scene, packed(), await loadTextures(), options.has('webgl'));
  const walk = new Walk(canvas, view.camera, new Floor(apartment, layout), [172, 152], [34, 40, 58]);

  const styles = $('styles'), shop = new Shop();
  let chosen: StyleId = STYLE_ORDER[0]!, picked: number | null = null;
  const choose = (id: StyleId) => { chosen = id; view.style(id); for (const b of styles.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === chosen)); if (picked !== null) shop.show(layout[picked]!.piece, id); };
  for (const id of STYLE_ORDER) {
    const s = STYLES[id], b = document.createElement('button');
    b.value = id; b.type = 'button';
    b.innerHTML = `<span class="swatches">${s.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${s.name}</span>`;
    b.onclick = () => choose(id);
    styles.append(b);
  }

  const pick = (i: number | null) => {
    picked = i; view.pick(i); card.hidden = i === null; hint.hidden = true;
    if (i === null) { shop.show(null, chosen); return; }
    const { piece } = layout[i]!;
    $('name').textContent = piece.name; $('size').textContent = `${feetAndInches(piece.w)} wide, ${feetAndInches(piece.d)} deep, ${piece.h < 2 ? 'flat' : `${feetAndInches(piece.h)} high`}`;
    shop.show(piece, chosen);
  };
  $('close').onclick = () => { pick(null); canvas.focus(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && picked !== null) pick(null); });
  const ray = new THREE.Raycaster();
  walk.onTap = (x, y) => {
    const box = canvas.getBoundingClientRect();
    view.camera.clearViewOffset();
    ray.setFromCamera(new THREE.Vector2((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2), view.camera);
    const hit = ray.intersectObjects(view.pieces, false)[0];
    if (!hit) return;
    const piece = hit.object.userData.piece as number | null;
    if (piece !== null) { if (piece !== picked) pick(piece); return; }
    if (picked !== null) pick(null);
    if (hit.point.y < 1) walk.goTo(hit.point.x, hit.point.z);
  };
  walk.onFirst = () => { hint.hidden = true; };

  const fit = () => view.resize(canvas.clientWidth, canvas.clientHeight);
  new ResizeObserver(fit).observe(canvas); fit();
  choose(chosen);
  if (options.has('offscreen')) view.offscreen();
  let said = '';
  const tell = () => { const q = view.quality, text = `${q.kind}, ${q.width} × ${q.height}${q.fps ? `, ${q.fps} frames a second moving` : ''}${view.settled ? ', sharp' : ''}`; if (text !== said) status.textContent = said = text; };
  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const moving = walk.step(now - last);
    last = now; view.frame(now, moving); tell();
  };
  requestAnimationFrame(loop);
  view.onFrame = () => { view.onFrame = undefined; document.body.classList.add('open'); };
  if (options.has('test')) Object.assign(window, { view, walk, pick, choose });
}
start().catch((e: unknown) => { document.body.classList.add('failed'); $('trouble').textContent = `The room can't open in this browser. ${e instanceof Error ? e.message : String(e)}`; });

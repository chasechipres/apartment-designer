import * as THREE from 'three/webgpu';
import { cornersOf } from '../light/bake.ts';
import { Floor } from '../plan/path.ts';
import { SHOWN, STYLE_ORDER, partsOf } from '../scene/home.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';
import type { Shops } from '../shop/links.ts';
import { corners, loadTextures, packed } from './assets.ts';
import { Room } from './room.ts';
import { load, save } from './settings.ts';
import { Shop } from './shop.ts';
import { CALM, View } from './view.ts';
import { Walk } from './walk.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('room'), status = $('status'), hint = $('hint'), panel = $('piece'), options = new URLSearchParams(location.search);
$('build').textContent = __BUILD__;
if (!window.claude) { for (const a of document.querySelectorAll<HTMLAnchorElement>('a.page')) a.href = __PAGE__; for (const p of document.querySelectorAll<HTMLElement>('.try')) p.hidden = false; } // the demo points to the page with Claude in it

async function start() {
  const parts = partsOf(SHOWN);
  if (cornersOf(parts) !== corners) throw new Error('The measured light belongs to an older room. Run npm run bake.');
  const view = await View.open(canvas, SHOWN.apartment, parts, await loadTextures(), options.has('webgl')), room = new Room(view, SHOWN, parts, packed());
  const walk = new Walk(canvas, view.camera, new Floor(SHOWN.apartment, SHOWN.layout), [172, 152], [34, 40, 58]);
  room.onSwap = () => { walk.floor = new Floor(SHOWN.apartment, room.home.layout); };

  // settings for the whole app
  const settings = load(), shop = new Shop(room, view, settings.shops), sheet = $('settings');
  for (const r of sheet.querySelectorAll<HTMLInputElement>('input[name=shops]')) { r.checked = r.value === settings.shops; r.onchange = () => { settings.shops = r.value as Shops; save(settings); shop.use(settings.shops); }; }
  const open = (on: boolean) => { sheet.hidden = !on; $('gear').setAttribute('aria-expanded', String(on)); if (on) sheet.querySelector<HTMLInputElement>('input:checked')?.focus(); else $('gear').focus(); };
  $('gear').onclick = () => { if (sheet.hidden) pick(null); open(Boolean(sheet.hidden)); };
  $('done').onclick = () => open(false);

  const styles = $('styles');
  const choose = (id: StyleId) => { room.setStyle(id); shop.setStyle(id); for (const b of styles.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === id)); };
  for (const id of STYLE_ORDER) {
    const s = STYLES[id], b = document.createElement('button');
    b.value = id; b.type = 'button';
    b.innerHTML = `<span class="swatches">${s.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${s.name}</span>`;
    b.onclick = () => choose(id);
    styles.append(b);
  }

  let picked: number | null = null;
  const pick = (i: number | null) => { picked = i; view.pick(i); panel.hidden = i === null; document.body.classList.toggle('picked', i !== null); if (i !== null) { sheet.hidden = true; hint.hidden = true; } shop.show(i);
    const low = matchMedia('(max-width:640px)').matches && i !== null;
    view.covered = low ? panel.offsetHeight / canvas.clientHeight : 0;
    if (low) { const p = room.home.layout[i]!, up = p.piece.kind === 'rug' ? 0 : p.piece.h / 2; walk.face(p.x, up, p.y, CALM); }
  };
  $('close').onclick = () => { pick(null); canvas.focus(); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!sheet.hidden) open(false); else if (picked !== null) pick(null); });
  const ray = new THREE.Raycaster();
  walk.onTap = (x, y) => {
    if (!sheet.hidden) { open(false); return; }
    const box = canvas.getBoundingClientRect();
    view.frameUp();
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
  new ResizeObserver(() => { if (view.covered && panel.offsetHeight) { view.covered = panel.offsetHeight / canvas.clientHeight; view.touch(); } }).observe(panel);
  choose(STYLE_ORDER[0]!);
  if (options.has('offscreen')) view.offscreen();
  let said = '';
  const tell = () => { const q = view.quality, text = `${q.kind}, ${q.width} × ${q.height}${q.fps ? `, ${q.fps} fps` : ''}`; if (text !== said) status.textContent = said = text; };
  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const moving = walk.step(now - last);
    last = now; view.frame(now, moving); tell();
  };
  requestAnimationFrame(loop);
  view.onFrame = () => { view.onFrame = undefined; document.body.classList.add('open'); };
  if (options.has('test')) Object.assign(window, { view, walk, room, pick, choose });
}
start().catch((e: unknown) => { document.body.classList.add('failed'); $('trouble').textContent = `The room can't open in this browser. ${e instanceof Error ? e.message : String(e)}`; });

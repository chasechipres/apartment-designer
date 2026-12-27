import * as THREE from 'three/webgpu';
import { cornersOf } from '../light/bake.ts';
import { Floor } from '../plan/path.ts';
import { SHOWN, STYLE_ORDER, partsOf } from '../scene/home.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';
import { List } from './list.ts';
import { Palette } from './palette.ts';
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
  const settings = load(SHOWN.layout.length), sheets = ['settings', 'list', 'colors'].map($), openers = { settings: $('gear'), list: $('list-open'), colors: $('colors-open') };
  const shop = new Shop(room, view, settings, () => { save(settings); list.draw(); }), list = new List(settings, SHOWN.layout, i => pick(i), () => { save(settings); list.draw(); shop.update(); });
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=shops]')) { r.checked = r.value === settings.shops; r.onchange = () => { settings.shops = r.value as Shops; save(settings); shop.update(); }; }
  type Sheet = keyof typeof openers;
  let picked: number | null = null;
  const showing = () => sheets.find(s => !s.hidden)?.id as Sheet | undefined;
  const open = (which: Sheet | null, focus = true) => {
    const was = showing();
    for (const s of sheets) { s.hidden = s.id !== which; openers[s.id as Sheet].setAttribute('aria-expanded', String(!s.hidden)); }
    document.body.classList.toggle('low', which === 'colors' || which === 'list');
    if (which) { pick(null); hint.hidden = true; const s = sheets.find(q => q.id === which)!; if (focus) s.querySelector<HTMLElement>('h2')!.focus(); if (which !== 'settings' && matchMedia('(max-width:640px)').matches) view.covered = s.offsetHeight / canvas.clientHeight; } else { if (picked === null) view.covered = 0; if (was && focus) openers[was].focus(); }
    view.touch();
  };
  for (const [name, b] of Object.entries(openers)) b.onclick = () => open(showing() === name ? null : name as Sheet);
  for (const b of document.querySelectorAll<HTMLElement>('.done')) b.onclick = () => open(null);

  const styles = $('styles');
  const palette = new Palette((part, name) => { if (name) settings.colors[part] = name; else delete settings.colors[part]; paint(); });
  const paint = () => { room.setStyle(settings.style, { ...settings.colors }); shop.update(); palette.draw(settings.style, settings.colors); save(settings); for (const b of styles.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === settings.style)); };
  const choose = (id: StyleId) => { settings.style = id; settings.colors = {}; paint(); }; // a style sets every color
  for (const id of STYLE_ORDER) {
    const s = STYLES[id], b = document.createElement('button');
    b.value = id; b.type = 'button';
    b.innerHTML = `<span class="swatches">${s.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${s.name}</span>`;
    b.onclick = () => choose(id);
    styles.append(b);
  }

  const pick = (i: number | null) => { picked = i; view.pick(i); panel.hidden = i === null; document.body.classList.toggle('picked', i !== null); if (i !== null) { open(null, false); hint.hidden = true; } shop.show(i);
    const low = matchMedia('(max-width:640px)').matches && i !== null;
    view.covered = low ? panel.offsetHeight / canvas.clientHeight : 0;
    if (low) { const p = room.home.layout[i]!, up = p.piece.kind === 'rug' ? 0 : p.piece.h / 2; walk.face(p.x, up, p.y, CALM); }
  };
  $('close').onclick = () => { pick(null); canvas.focus(); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (showing()) open(null); else if (picked !== null) pick(null); });
  const ray = new THREE.Raycaster();
  walk.onTap = (x, y) => {
    if (showing()) { open(null); return; }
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
  paint();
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

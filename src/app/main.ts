import * as THREE from 'three/webgpu';
import { cornersOf } from '../light/bake.ts';
import { Floor } from '../plan/path.ts';
import { sizeOf } from '../plan/scale.ts';
import { SHOWN, STYLE_ORDER, partsOf } from '../scene/home.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';
import { asker, looker } from '../shop/claude.ts';
import { Ask } from './ask.ts';
import { Carry } from './carry.ts';
import { List } from './list.ts';
import { Palette } from './palette.ts';
import { corners, loadTextures, packed } from './assets.ts';
import { Room } from './room.ts';
import { Made } from './made.ts';
import { coats, shown } from './mine.ts';
import { OwnPieces } from './own.ts';
import { Keeper } from './settings.ts';
import { swipe } from './swipe.ts';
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
  room.onChange = () => walk.refloor(new Floor(SHOWN.apartment, room.home.layout.filter(p => p !== null)));

  // settings for the whole app
  const keeper = new Keeper(), { settings } = keeper, sheets = ['settings', 'list', 'own', 'colors', 'ask'].map($), openers = { settings: $('gear'), list: $('list-open'), own: $('own-open'), colors: $('colors-open'), ask: $('ask-open') };
  const list = new List(settings, i => pick(i));
  type Sheet = keyof typeof openers;
  let picked: number | null = null, ask: Ask | null = null;
  const label = () => { const p = picked === null ? null : room.home.layout[picked]?.piece; if (p) { $('name').textContent = p.name; $('size').textContent = sizeOf(p); } };
  const showing = () => sheets.find(s => !s.hidden)?.id as Sheet | undefined;
  const open = (which: Sheet | null, focus = true) => {
    const was = showing();
    for (const s of sheets) { s.hidden = s.id !== which; openers[s.id as Sheet].setAttribute('aria-expanded', String(!s.hidden)); }
    document.body.classList.toggle('low', which !== null && which !== 'settings');
    if (which) { pick(null); hint.hidden = true; const s = sheets.find(q => q.id === which)!; if (focus) (which === 'ask' && matchMedia('(hover:hover)').matches ? $('wish') : s.querySelector<HTMLElement>('h2')!).focus(); if (which !== 'settings' && matchMedia('(max-width:640px)').matches) view.covered = s.offsetHeight / canvas.clientHeight; } else { if (picked === null) view.covered = 0; if (was && focus) openers[was === 'own' ? 'list' : was].focus(); }
    ask?.draw();
    view.touch();
  };
  $('fold').onclick = () => open(null);
  for (const [name, b] of Object.entries(openers)) b.onclick = () => open(showing() === name ? null : name as Sheet);
  for (const b of document.querySelectorAll<HTMLElement>('.done')) b.onclick = () => open(null);

  const styles = $('styles');
  const palette = new Palette((part, name) => { if (name) settings.colors[part] = name; else delete settings.colors[part]; change(); });
  /** Draws the room and every panel the way the settings say. */
  const show = () => {
    room.show(settings.style, settings.colors, shown(settings), coats(settings));
    if (picked !== null && !room.home.layout[picked]) pick(null);
    label(); own.pick(picked); list.draw(); palette.draw(settings.style, settings.colors);
    for (const b of styles.querySelectorAll('button')) { const on = b.value === settings.style; b.setAttribute('aria-pressed', String(on)); if (on) styles.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - styles.clientWidth / 2; }
  };
  /** Shows a change and saves it, as one step to undo. */
  const change = () => { show(); keeper.save(); drawn(); }, drawn = () => { carry.draw(); made.draw(); own.draw(); }, busy = (on: boolean) => { made.busy = on; made.draw(); };
  const carry = new Carry(keeper, change), made = new Made(keeper, change, text => { $('carried').textContent = text; ask?.tell(text); });
  const own = new OwnPieces({ settings, pick: i => pick(i), open: () => open('own', false), busy, free: () => !made.busy, change: id => { show(); keeper.save([id]); drawn(); } });
  const choose = (id: StyleId) => { settings.style = id; settings.colors = {}; change(); }; // a style sets every color
  for (const id of STYLE_ORDER) {
    const s = STYLES[id], b = document.createElement('button');
    b.value = id; b.type = 'button';
    b.innerHTML = `<span class="swatches">${s.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${s.name}</span>`;
    b.onclick = () => choose(id);
    styles.append(b);
  }

  const pick = (i: number | null) => { picked = i; if (i !== null && ask) ask.context.tapped = i; view.pick(i); panel.hidden = i === null; document.body.classList.toggle('picked', i !== null); if (i !== null) { open(null, false); hint.hidden = true; } label(); own.pick(i);
    const low = matchMedia('(max-width:640px)').matches && i !== null;
    view.covered = low ? panel.offsetHeight / canvas.clientHeight : 0;
    if (low) { const p = room.home.layout[i]!, up = p.piece.kind === 'rug' ? 0 : p.piece.h / 2; walk.face(p.x, up, p.y, CALM); }
  };
  const phone = matchMedia('(max-width:640px)');
  for (const s of sheets) if (s.id !== 'settings') swipe(s, () => phone.matches, () => open(null));
  swipe(panel, () => phone.matches, () => pick(null));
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
  const cover = new ResizeObserver(() => { const s = [panel, ...sheets].find(e => e.offsetHeight); if (view.covered && s) { view.covered = s.offsetHeight / canvas.clientHeight; view.touch(); } });
  for (const s of [panel, ...sheets]) cover.observe(s);
  // a phone's keyboard lies over the page, so the panels move up by as much as it covers
  const seen = window.visualViewport, keys = () => { document.body.style.setProperty('--keys', `${seen!.scale === 1 ? Math.max(0, Math.round(innerHeight - seen!.height - seen!.offsetTop)) : 0}px`); };
  if (seen) seen.onresize = seen.onscroll = keys;
  show(); drawn();
  if (await carry.fromLink()) open('list', false);
  void asker().then(claude => {
    if (!claude) return;
    const there = (on: boolean) => { $('ask-row').hidden = !on; document.body.classList.toggle('asks', on); };
    there(true);
    ask = new Ask({ settings, ask: claude, show, busy, free: () => !made.busy, gone: () => { if (!showing()) open('ask', false); there(false); }, // so nobody misses why the box went
      save: about => { keeper.save(about?.map(i => settings.ids[i]!)); drawn(); },
      spot: () => { const { at, yaw } = walk.spot; return { at, to: [at[0] - Math.sin(yaw) * 60, at[1] - Math.cos(yaw) * 60] }; } });
  });
  void looker().then(l => { if (l) own.allow(l); });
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
  if (options.has('test')) Object.assign(window, { view, walk, room, pick, choose, settings, keeper });
}
start().catch((e: unknown) => { document.body.classList.add('failed'); $('trouble').textContent = `The room can't open in this browser. ${e instanceof Error ? e.message : String(e)}`; });

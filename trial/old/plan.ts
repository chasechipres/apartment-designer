// The floor plan screen: Claude reads a picture, or you draw the rooms, and then you fix what's wrong before walking in.
import { WALLS, USUAL, outdoors, settle, type Draft, type Mark, type MarkKind } from './draft.ts';
import { question, read, resize } from './read.ts';
import { feetAndInches, parseLength } from '../../src/plan/scale.ts';
import type { Point, Rect, RoomKind } from '../../src/plan/types.ts';
import { looker, trouble } from '../claude.ts';
import { snapped, upright } from '../picture.ts';
import type { Box } from '../lines.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BLANK: Draft = { name: 'My apartment', rooms: [{ id: 'room-0', name: 'Living room', kind: 'living', rect: { x: 0, y: 0, w: 180, h: 144 } }], marks: [{ id: 'door-0', kind: 'door', at: [40, 144], width: 36 }, { id: 'window-0', kind: 'window', at: [90, 0], width: 72 }] };
const NAMES: Record<RoomKind, string> = { living: 'Living room', bedroom: 'Bedroom', kitchen: 'Kitchen', bath: 'Bathroom', hall: 'Hall', closet: 'Closet' };
export interface Picture { blob: Blob; w: number; h: number; /** Inches to a pixel. */ scale: number }
type Part = 'all' | 'left' | 'right' | 'top' | 'bottom';

export class PlanScreen {
  /** Someone is happy with the plan. */
  took = 0; private past: string[] = []; private last = '';
  onDone: ((draft: Draft, picture: Picture | null) => void) | undefined; onDelete: (() => void) | undefined;
  private draft: Draft = BLANK; private picture: Picture | null = null; private url = ''; private known = true; private picked: { room?: string; mark?: string } = {}; private reading: AbortController | null = null; private box: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private drag: { id: number; from: Point; part: Part; rooms: Draft['rooms']; marks: Mark[] } | null = null;
  private readonly screen = $('plan'); private readonly svg = document.querySelector<SVGSVGElement>('#drawing')!; private readonly say = $('plan-note');

  constructor() {
    $('plan-close').onclick = () => this.close();
    $<HTMLInputElement>('plan-file').onchange = e => { const input = e.target as HTMLInputElement, f = input.files?.[0]; input.value = ''; if (f) void this.take(f); };
    $('plan-blank').onclick = () => { this.edit(structuredClone(BLANK), null); };
    $('plan-stop').onclick = () => { this.reading?.abort(); };
    $('plan-undo').onclick = () => { const was = this.past.pop(); if (was) { this.last = was; this.draft = JSON.parse(was) as Draft; this.pick({}); } };
    $('plan-go').onclick = () => this.done();
    $('plan-delete').onclick = () => { const b = $('plan-delete'); if (b.dataset.sure) { this.close(); this.onDelete?.(); } else { b.dataset.sure = 'yes'; b.textContent = 'Tap again to delete'; } };
    for (const b of this.screen.querySelectorAll<HTMLButtonElement>('[data-add]')) b.onclick = () => this.add(b.dataset.add as MarkKind | 'room');
    const known = $<HTMLFormElement>('known');
    known.onsubmit = e => { e.preventDefault(); const inches = parseLength($<HTMLInputElement>('known-size').value), r = this.draft.rooms.find(q => q.id === $<HTMLSelectElement>('known-room').value); if (!inches || inches < 24 || !r) { this.say.textContent = 'Type a length like 12 ft 6 in, or 3.8 m.'; return; } this.rescale(inches / r.rect.w); };
    $<HTMLSelectElement>('known-room').onchange = () => this.pick({ room: $<HTMLSelectElement>('known-room').value });
    $('show-picture').onchange = () => this.render();
    // the chosen room
    $('room-name').oninput = () => { const r = this.room; if (r) { r.name = $<HTMLInputElement>('room-name').value; this.render(false); } };
    $('room-kind').onchange = () => { const r = this.room; if (r) { const k = $<HTMLSelectElement>('room-kind').value as RoomKind; if (Object.values(NAMES).includes(r.name)) r.name = NAMES[k]; r.kind = k; this.render(); } };
    for (const [id, side] of [['room-w', 'w'], ['room-h', 'h']] as const) $(id).onchange = () => { const r = this.room, v = parseLength($<HTMLInputElement>(id).value); if (r && v && v >= 18 && v <= 1200) this.stretch(r.id, side, v); this.render(); };
    $('room-delete').onclick = () => { this.draft.rooms = this.draft.rooms.filter(r => r.id !== this.picked.room); this.pick({}); };
    // the chosen door, opening or window
    $('mark-kind').onchange = () => { const m = this.mark; if (m) { m.kind = $<HTMLSelectElement>('mark-kind').value as MarkKind; m.width = USUAL[m.kind]; this.render(); } };
    $('mark-width').onchange = () => { const m = this.mark, v = parseLength($<HTMLInputElement>('mark-width').value); if (m && v && v >= 18 && v <= 300) m.width = v; this.render(); };
    $('mark-into').onclick = () => { const m = this.mark; if (m) { m.into = !m.into; this.render(); } };
    $('mark-hinge').onclick = () => { const m = this.mark; if (m) { m.hinge = !m.hinge; this.render(); } };
    $('mark-delete').onclick = () => { this.draft.marks = this.draft.marks.filter(m => m.id !== this.picked.mark); this.pick({}); };
    this.svg.addEventListener('pointerdown', e => this.down(e)); this.svg.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel'] as const) this.svg.addEventListener(t, () => { if (this.drag) { this.drag = null; this.tidy(); this.render(); } });
    this.svg.addEventListener('keydown', e => { const id = (e.target as Element).closest('[data-room],[data-mark]') as SVGElement | null; if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.pick(id.dataset.room ? { room: id.dataset.room } : { mark: id.dataset.mark! }); } });
    new ResizeObserver(() => { if (!this.screen.hidden) this.render(false); }).observe(this.svg);
  }
  private get room() { return this.draft.rooms.find(r => r.id === this.picked.room); }
  private get mark() { return this.draft.marks.find(m => m.id === this.picked.mark); }
  get open() { return !this.screen.hidden; }

  /** Opens on a new plan, or on one made before. */
  start(draft?: Draft, picture?: Picture | null) {
    this.screen.hidden = false; $('plan-delete').hidden = !draft; delete $('plan-delete').dataset.sure; $('plan-delete').textContent = 'Delete this apartment';
    if (draft) { this.edit(structuredClone(draft), picture ?? null); return; }
    this.stage('choose'); void looker().then(l => { $('plan-claude').textContent = l ? 'Claude reads the rooms and the sizes printed on it, then you fix what’s off. A photo or a screenshot works.' : 'It goes under your drawing, so you can trace the rooms. A photo or a screenshot works.'; });
    $('plan-pick').focus();
  }
  close() { this.reading?.abort(); this.screen.hidden = true; $('homes-open').focus(); }
  private stage(s: 'choose' | 'reading' | 'edit') { this.screen.dataset.stage = s; if (s !== 'edit') this.say.textContent = ''; }
  private edit(draft: Draft, picture: Picture | null, known = true) {
    if (this.url) URL.revokeObjectURL(this.url);
    this.draft = draft; this.picture = picture; this.url = picture ? URL.createObjectURL(picture.blob) : ''; this.known = known; this.picked = {};
    this.past = []; this.last = ''; this.stage('edit'); this.tidy(); this.pick({});
  }

  private async take(file: File) {
    let blob: Blob, w: number, h: number, tidy: (box: Box) => Box;
    try {
      ({ blob, w, h, tidy } = await upright(file));
    } catch { this.stage('choose'); this.say.textContent = 'That file didn’t open as a picture. Try a screenshot of it.'; return; }
    const trace = (why: string) => { // draw over it instead
      const scale = 336 / Math.max(w, h), size = Math.min(w, h) * scale * .4;
      this.edit({ name: 'My apartment', rooms: [{ id: 'room-0', name: 'Living room', kind: 'living', rect: { x: w * scale / 2 - size / 2, y: h * scale / 2 - size / 2, w: size, h: size } }], marks: [] }, { blob, w, h, scale }, false); this.say.textContent = why;
    };
    const look = await looker();
    if (!look) { trace('Move and stretch the room to match one on the picture, then add the others.'); return; }
    this.stage('reading'); const img = $<HTMLImageElement>('plan-preview'), url = URL.createObjectURL(blob); img.src = url;
    const call = this.reading = new AbortController();
    try {
      const began = performance.now(), got = read(snapped(await look(question(w, h), blob, call.signal), tidy), w, h); this.took = performance.now() - began;
      if (this.reading !== call || call.signal.aborted) return;
      if (got) this.edit(got.draft, { blob, w, h, scale: got.scale }, got.scaled); else trace('Claude didn’t find a floor plan in this picture. You can still trace it.');
    } catch (e) { if (this.open) { const t = trouble(e); if (t) trace(`${t.say} You can still trace it.`); else this.stage('choose'); } } finally { if (this.reading === call) this.reading = null; URL.revokeObjectURL(url); }
  }

  private pick(p: { room?: string; mark?: string }) { this.picked = p; this.render(); }
  private rescale(by: number) { this.draft = resize(this.draft, by); if (this.picture) this.picture.scale *= by; this.known = true; this.past = []; this.last = ''; this.tidy(); this.pick({}); }
  /** Keeps the walls where they were snapped to. */
  private tidy() { const { apartment, from } = settle(this.draft); this.draft.rooms.forEach((r, i) => { const q = apartment.rooms[i]!.rect; r.rect = { ...q, x: q.x + from[0], y: q.y + from[1] }; }); }
  /** A new size for one room pushes everything past its far wall along. */
  private stretch(id: string, side: 'w' | 'h', to: number) {
    const r = this.draft.rooms.find(q => q.id === id)!.rect, at = side === 'w' ? 'x' : 'y', i = side === 'w' ? 0 : 1, end = r[at] + r[side], by = to - r[side];
    for (const q of this.draft.rooms) if (q.id !== id) { if (q.rect[at] > end - 10) q.rect[at] += by; else if (Math.abs(q.rect[at] + q.rect[side] - end) < 10) q.rect[side] = Math.max(18, q.rect[side] + by); }
    for (const m of this.draft.marks) if (m.at[i]! > end - 10) m.at = i ? [m.at[0], m.at[1] + by] : [m.at[0] + by, m.at[1]];
    r[side] = to; this.tidy();
  }
  private add(what: MarkKind | 'room') {
    const n = Date.now().toString(36);
    if (what === 'room') {
      const right = Math.max(...this.draft.rooms.map(r => r.rect.x + r.rect.w), 0), top = Math.min(...this.draft.rooms.map(r => r.rect.y));
      this.draft.rooms.push({ id: `room-${n}`, name: NAMES.bedroom, kind: 'bedroom', rect: { x: this.draft.rooms.length ? right + 5 : 0, y: Number.isFinite(top) ? top : 0, w: 132, h: 120 } }); this.pick({ room: `room-${n}` }); return;
    }
    const mark: Mark = { id: `${what}-${n}`, kind: what, at: [0, 0], width: USUAL[what] }, rooms = [...this.draft.rooms].sort((a, b) => Number(b.id === this.picked.room) - Number(a.id === this.picked.room));
    for (const r of rooms) for (const w of WALLS) for (const share of [.5, .25, .75]) {
      const { x, y, w: wide, h: deep } = r.rect;
      mark.at = w === 'top' ? [x + wide * share, y] : w === 'bottom' ? [x + wide * share, y + deep] : w === 'left' ? [x, y + deep * share] : [x + wide, y + deep * share];
      if (this.draft.marks.every(m => Math.hypot(m.at[0] - mark.at[0], m.at[1] - mark.at[1]) > (m.width + mark.width) / 2) && !settle({ ...this.draft, marks: [mark] }).lost.length) { this.draft.marks.push(mark); this.pick({ mark: mark.id }); return; }
    }
    this.say.textContent = what === 'open' ? 'An opening needs two rooms side by side.' : 'There’s no free wall for it.';
  }
  private done() {
    const { over } = settle(this.draft), name = (id: string) => this.draft.rooms.find(r => r.id === id)!.name;
    if (!this.draft.rooms.length) { this.say.textContent = 'Add a room first.'; return; }
    if (over.length) { this.say.textContent = `${name(over[0]![0])} and ${name(over[0]![1])} are on top of each other. Move one of them.`; return; }
    if (!this.known) { this.say.textContent = 'Give one real length first, so everything is the right size.'; $('known-size').focus(); return; }
    this.screen.hidden = true; this.onDone?.(this.draft, this.picture);
  }

  private at(e: PointerEvent): Point { const m = this.svg.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y]; }
  private down(e: PointerEvent) {
    if (this.drag) return;
    const t = (e.target as Element).closest<SVGElement>('[data-room],[data-mark]');
    if (!t) { this.pick({}); return; }
    const { room, mark, part = 'all' } = t.dataset;
    this.svg.setPointerCapture(e.pointerId);
    this.pick(room ? { room } : { mark: mark! });
    this.drag = { id: e.pointerId, from: this.at(e), part: part as Part, rooms: structuredClone(this.draft.rooms), marks: structuredClone(this.draft.marks) };
  }
  private move(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const p = this.at(e), dx = p[0] - d.from[0], dy = p[1] - d.from[1], mark = this.mark, room = this.room;
    if (Math.hypot(dx, dy) < 3) return;
    if (mark) { const was = d.marks.find(m => m.id === mark.id)!; mark.at = [was.at[0] + dx, was.at[1] + dy]; }
    if (room) {
      const w = d.rooms.find(r => r.id === room.id)!.rect, l = w.x + (d.part === 'all' ? dx : d.part === 'left' ? Math.min(dx, w.w - 24) : 0), r = w.x + w.w + (d.part === 'all' ? dx : d.part === 'right' ? Math.max(dx, 24 - w.w) : 0), t = w.y + (d.part === 'all' ? dy : d.part === 'top' ? Math.min(dy, w.h - 24) : 0), b = w.y + w.h + (d.part === 'all' ? dy : d.part === 'bottom' ? Math.max(dy, 24 - w.h) : 0);
      room.rect = { x: l, y: t, w: r - l, h: b - t };
      // what's in the walls that move goes with them
      this.draft.marks.forEach((m, i) => {
        const [x, y] = d.marks[i]!.at, high = y > w.y - 10 && y < w.y + w.h + 10, wide = x > w.x - 10 && x < w.x + w.w + 10, on = { left: high && Math.abs(x - w.x) < 12, right: high && Math.abs(x - w.x - w.w) < 12, top: wide && Math.abs(y - w.y) < 12, bottom: wide && Math.abs(y - w.y - w.h) < 12 };
        m.at = d.part === 'all' ? (Object.values(on).some(Boolean) ? [x + dx, y + dy] : [x, y]) : on[d.part] ? [x + (d.part === 'left' ? l - w.x : d.part === 'right' ? r - w.x - w.w : 0), y + (d.part === 'top' ? t - w.y : d.part === 'bottom' ? b - w.y - w.h : 0)] : [x, y];
      });
    }
    this.render();
  }

  private render(fields = true) {
    if (this.screen.dataset.stage !== 'edit') return;
    const { apartment: a, lost, over, from } = settle(this.draft), pic = this.picture, svg = this.svg;
    if (!this.drag) {
      const all = pic ? { x: 0, y: 0, w: pic.w * pic.scale, h: pic.h * pic.scale } : { x: from[0], y: from[1], w: a.width, h: a.depth }, l = Math.min(all.x, from[0]) - 14, t = Math.min(all.y, from[1]) - 14;
      this.box = { x: l, y: t, w: Math.max(all.x + all.w, from[0] + a.width) + 14 - l, h: Math.max(all.y + all.h, from[1] + a.depth) + 14 - t };
    }
    const b = this.box, u = Math.max(b.w / (svg.clientWidth || 1), b.h / (svg.clientHeight || 1)); // inches to a dot on the screen
    svg.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
    const make = (tag: string, at: Record<string, string | number>, text = '') => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v)); e.textContent = text; return e; };
    const out: Element[] = [], seen = $<HTMLInputElement>('show-picture').checked && pic;
    if (seen) out.push(make('image', { href: this.url, x: 0, y: 0, width: pic.w * pic.scale, height: pic.h * pic.scale, opacity: .75 }));
    const g = make('g', { transform: `translate(${from[0]} ${from[1]})` }), clash = new Set(over.flat());
    for (const r of a.rooms) g.append(make('rect', { ...{ x: r.rect.x, y: r.rect.y, width: r.rect.w, height: r.rect.h }, class: `room${r.id === this.picked.room ? ' on' : ''}${clash.has(r.id) ? ' clash' : ''}${seen ? ' see' : ''}`, 'stroke-width': 2.5 * u, 'data-room': r.id, tabindex: 0, role: 'button', 'aria-label': `${r.name}, ${feetAndInches(r.rect.w)} by ${feetAndInches(r.rect.h)}` }));
    for (const w of a.windows) { const o = outdoors(a, w); g.append(make('rect', { x: w.w < w.h ? (o < 0 ? w.x + w.w - 5 : w.x) : w.x, y: w.w < w.h ? w.y : o < 0 ? w.y + w.h - 5 : w.y, width: w.w < w.h ? 5 : w.w, height: w.w < w.h ? w.h : 5, class: 'window' })); }
    for (const o of a.openings) g.append(make('rect', { x: o.x - 1, y: o.y - 1, width: o.w + 2, height: o.h + 2, class: 'gap' }));
    for (const d of a.doors) { const [x, y] = d.hinge, c = [x + d.closed[0] * d.width, y + d.closed[1] * d.width], o = [x + d.open[0] * d.width, y + d.open[1] * d.width]; g.append(make('rect', { x: d.gap.x - 1, y: d.gap.y - 1, width: d.gap.w + 2, height: d.gap.h + 2, class: 'gap' }), make('path', { d: `M${o[0]} ${o[1]}L${x} ${y}M${o[0]} ${o[1]}A${d.width} ${d.width} 0 0 ${d.open[0] * d.closed[1] - d.open[1] * d.closed[0] > 0 ? 1 : 0} ${c[0]} ${c[1]}`, class: 'door', 'stroke-width': 1.5 * u })); }
    for (const r of a.rooms) {
      const text = 13 * u, fits = r.rect.w > r.name.length * text * .5 && r.rect.h > text * 1.4, cx = r.rect.x + r.rect.w / 2, cy = r.rect.y + r.rect.h / 2, both = r.rect.h > text * 3 && r.rect.w > text * 6;
      if (fits) g.append(make('text', { x: cx, y: cy + (both ? -text * .2 : text * .35), 'font-size': text, class: 'name' }, r.name));
      if (both) g.append(make('text', { x: cx, y: cy + text, 'font-size': text * .92, class: 'size' }, `${feetAndInches(r.rect.w)} × ${feetAndInches(r.rect.h)}`));
    }
    out.push(g);
    const places = new Map<string, Point>([...a.doors.map(d => [d.id, [d.gap.x + d.gap.w / 2 + from[0], d.gap.y + d.gap.h / 2 + from[1]]] as [string, Point])]);
    for (const m of this.draft.marks) { // the ones that aren't doors are found by where they were put
      const p = places.get(m.id) ?? [...a.windows, ...a.openings].map(r => [r.x + r.w / 2 + from[0], r.y + r.h / 2 + from[1]] as Point).sort((p, q) => Math.hypot(p[0] - m.at[0], p[1] - m.at[1]) - Math.hypot(q[0] - m.at[0], q[1] - m.at[1]))[0] ?? m.at, on = m.id === this.picked.mark, gone = lost.includes(m.id), [x, y] = gone ? m.at : p;
      if (on || gone) out.push(make('circle', { cx: x, cy: y, r: 9 * u, class: gone ? 'dot gone' : 'dot', 'stroke-width': 2 * u }));
      out.push(make('circle', { cx: x, cy: y, r: 18 * u, class: 'hit', 'data-mark': m.id, tabindex: 0, role: 'button', 'aria-label': `${m.kind === 'open' ? 'Opening' : m.kind === 'door' ? 'Door' : 'Window'}, ${feetAndInches(m.width)}` }));
    }
    const on = a.rooms.find(r => r.id === this.picked.room);
    if (on) for (const [part, x, y] of [['left', 0, .5], ['right', 1, .5], ['top', .5, 0], ['bottom', .5, 1]] as const) { const cx = from[0] + on.rect.x + on.rect.w * x, cy = from[1] + on.rect.y + on.rect.h * y; out.push(make('circle', { cx, cy, r: 7 * u, class: 'dot', 'stroke-width': 2 * u }), make('circle', { cx, cy, r: 20 * u, class: 'hit', 'data-room': on.id, 'data-part': part })); }
    svg.replaceChildren(...out);
    if (!fields) return;
    if (!this.drag) { const now = JSON.stringify(this.draft); if (now !== this.last) { if (this.last) this.past.push(this.last); this.last = now; } $<HTMLButtonElement>('plan-undo').disabled = !this.past.length; }
    const m = this.mark, r = this.room;
    $('edit-room').hidden = !r; $('edit-mark').hidden = !m; $('edit-none').hidden = Boolean(r || m); $('known').hidden = this.known; $('picture-row').hidden = !pic;
    if (r && on) { $<HTMLInputElement>('room-name').value = r.name; $<HTMLSelectElement>('room-kind').value = r.kind; $<HTMLInputElement>('room-w').value = feetAndInches(on.rect.w); $<HTMLInputElement>('room-h').value = feetAndInches(on.rect.h); }
    if (m) { $<HTMLSelectElement>('mark-kind').value = m.kind; $<HTMLInputElement>('mark-width').value = feetAndInches(m.width); $('mark-into').hidden = $('mark-hinge').hidden = m.kind !== 'door'; }
    if (!this.known) { const s = $<HTMLSelectElement>('known-room'), was = s.value; s.replaceChildren(...this.draft.rooms.map(q => new Option(q.name, q.id))); s.value = this.draft.rooms.some(q => q.id === was) ? was : this.draft.rooms[0]?.id ?? ''; }
    this.say.textContent = over.length ? 'Rooms in red are on top of each other. Move one of them.' : lost.length ? 'A dot in red isn’t on a wall yet. Drag it to one, or delete it.' : '';
  }
}

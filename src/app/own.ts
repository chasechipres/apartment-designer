// Adding a piece of one's own from a picture and its size, on the Claude page only, and what one can do with such a piece afterwards.
import { SETUPS } from '../own/setups.ts';
import { answer, again, question } from '../own/read.ts';
import { wayIn } from '../plan/checks.ts';
import { parseLength } from '../plan/scale.ts';
import type { Own } from '../plan/types.ts';
import { SHOWN } from '../scene/home.ts';
import { trouble, type Looker } from '../shop/claude.ts';
import { and } from './made.ts';
import { NoRoom, arrange, ownSize, shown, type Mine } from './mine.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Inches from what someone typed. A bare number is inches here, since that's how furniture is sold in the US. */
export const inches = (text: string) => /^\d+(\.\d+)?$/.test(text.trim()) ? Number(text) : parseLength(text);
const low = (s: string) => s.toLowerCase(), paint = () => new Promise(done => setTimeout(done, 50)); // the page gets to draw before the room works out a place
const nowhere = ({ without }: Pick<NoRoom, 'without'>) => `There’s no room for it, even with other furniture moved.${without.length ? ` It would fit without the ${and(without)}.` : ''}`;
interface Page { settings: Mine; /** Draws the room again, and saves it as one step to undo. `about` is the piece's id. */ change(about: string): void; pick(piece: number | null): void; /** Opens the sheet to add one. */ open(): void; /** Claude started or stopped. */ busy(on: boolean): void; free(): boolean }

export class OwnPieces {
  private readonly page: Page; private looker: Looker | null = null; private running: AbortController | null = null; private piece: number | null = null;
  /** The pictures of this visit, by the piece made from them, to look at again when something's wrong. */
  private readonly pictures = new Map<string, Blob>();
  /** A piece that found no room yet, so that Claude needn't build it twice. */
  private ready: { from: string; picture: File; own: Own } | null = null;
  constructor(page: Page) {
    this.page = page;
    $<HTMLFormElement>('own-form').onsubmit = e => { e.preventDefault(); if (this.running) this.running.abort(); else void this.add(); };
    $<HTMLFormElement>('fix-form').onsubmit = e => { e.preventDefault(); if (this.running) this.running.abort(); else void this.fix(); };
    for (const { name } of SETUPS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => void this.setup(name); $('setups').append(b); }
    $('turn').onclick = () => this.turn();
    $('take-out').onclick = () => { const p = this.here; if (p && this.idle('piece-say')) { arrange(page.settings, [{ id: p.piece.name, remove: true }]); page.change(this.id); page.pick(null); } };
  }
  /** From here on Claude can look at pictures. */
  allow(looker: Looker) { this.looker = looker; $<HTMLInputElement>('own-picture').accept = looker.types.join(','); $('own-open').hidden = false; this.pick(this.piece); }
  private get here() { return this.piece === null ? null : shown(this.page.settings)[this.piece] ?? null; }
  private get id() { return this.page.settings.ids[this.piece!]!; }
  /** Another piece was picked, or none. */
  pick(i: number | null) {
    if (i !== this.piece) { $('piece-say').textContent = ''; $<HTMLInputElement>('wrong').value = ''; }
    this.piece = i; $('own-piece').hidden = !this.here?.piece.own; $('fix-form').hidden = !this.looker;
  }
  /** After any change to the room. */
  draw() {
    const list = $<HTMLSelectElement>('own-place'), was = list.value;
    list.replaceChildren(new Option('Wherever it fits', ''), ...shown(this.page.settings).flatMap(p => p ? [new Option(`In place of the ${low(p.piece.name)}`, p.piece.name)] : []));
    list.value = was; if (list.selectedIndex < 0) list.value = '';
  }
  private idle(say: string) { if (!this.page.free()) $(say).textContent = 'Claude is still changing the room. Try again when it’s done.'; return this.page.free(); }
  /** Runs one question to Claude with its button as Stop, and says what went wrong. */
  private async run(button: HTMLButtonElement, say: HTMLElement, work: (signal: AbortSignal) => Promise<void>) {
    const call = this.running = new AbortController(), name = button.textContent, entry = $('own-open').textContent;
    button.textContent = 'Stop'; $('own-open').textContent = 'Claude is building your furniture'; this.page.busy(true);
    try { await work(call.signal); } catch (e) { const t = e instanceof NoRoom ? null : trouble(e); say.textContent = e instanceof NoRoom ? this.full(e) : t?.say ?? 'Stopped.'; }
    this.running = null; button.textContent = name; $('own-open').textContent = entry; this.page.busy(false);
  }
  private async add() {
    const say = $('own-say'), { settings } = this.page, picture = $<HTMLInputElement>('own-picture').files?.[0], [w, d, h] = ['own-w', 'own-d', 'own-h'].map(id => inches($<HTMLInputElement>(id).value)), size = ownSize(w, d, h);
    if (!picture || !this.looker || !this.idle('own-say')) return;
    if ([w, d, h].includes(null)) { say.textContent = 'Write each size like 34, 34 in, 2 ft 10 in or 86 cm.'; return; }
    if (typeof size === 'string') { say.textContent = `${size}.`; return; }
    let at: number | null = null, news = '';
    await this.run($<HTMLButtonElement>('own-build'), say, async signal => {
      const from = JSON.stringify(size);
      if (this.ready?.picture !== picture || this.ready.from !== from) {
        say.textContent = 'Claude is building it. This can take a minute or two.';
        const own = answer(await this.looker!.look(question(size), picture, signal));
        if (!own) { say.textContent = 'Claude didn’t find one clear piece of furniture in that picture. Try one that shows the whole piece.'; return; }
        this.ready = { from, picture, own };
      }
      const { own } = this.ready, out = $<HTMLSelectElement>('own-place').value;
      say.textContent = 'Finding a place for it'; await paint();
      const done = this.put([{ own, width: size.w, depth: size.d, height: size.h }, ...(out ? [{ id: out, remove: true }] : [])]), p = shown(settings)[at = done.at]!;
      news = [done.moved, wayIn(SHOWN.apartment, p.piece).fits ? '' : 'It may not go through the front door in one piece.'].filter(Boolean).join(' ') || 'It’s in your room.';
      this.pictures.set(JSON.stringify(p.piece.own), picture); this.ready = null;
      say.textContent = ''; $<HTMLFormElement>('own-form').reset(); this.page.change(settings.ids[at]!);
    });
    if (at !== null) { this.page.pick(at); $('piece-say').textContent = news; } else if ($('own').hidden) this.page.open();
  }
  /** Changes the room, and says where the new piece of one's own is, and what else moved or went. */
  private put(changes: unknown[]) {
    const { settings } = this.page, was = shown(settings);
    arrange(settings, changes);
    const now = shown(settings), moved = now.flatMap((q, i) => q && was[i] && (q.x !== was[i].x || q.y !== was[i].y || q.turn !== was[i].turn) ? [low(q.piece.name)] : []);
    return { at: now.findIndex((p, i) => p?.piece.own && !was[i]), moved: moved.length ? `To make room, the ${and(moved)} moved.` : '', went: was.flatMap((p, i) => p && !now[i] ? [low(p.piece.name)] : []) };
  }
  /** Adds a setup that's ready. Needs no Claude. */
  private async setup(name: string) {
    const say = $('setup-say'), { page } = this;
    if (!this.idle('setup-say')) return;
    page.busy(true); say.textContent = 'Finding a place for it'; await paint();
    try {
      const { at, moved, went } = this.put([{ add: name }]);
      say.textContent = ''; page.change(page.settings.ids[at]!); page.pick(at);
      $('piece-say').textContent = [went.length ? `It took the place of the ${and(went)}.` : '', moved].filter(Boolean).join(' ') || 'It’s in your room.';
    } catch (e) { say.textContent = e instanceof NoRoom ? nowhere(e) : 'It couldn’t be added, so nothing changed.'; }
    page.busy(false);
  }
  /** Says what would have to go, and chooses that, so that one more press does it. */
  private full({ without }: NoRoom) {
    if (without.length !== 1) return nowhere({ without });
    const list = $<HTMLSelectElement>('own-place'); list.value = [...list.options].find(o => low(o.value) === without[0])?.value ?? '';
    return `There’s no room for it, even with other furniture moved. It would fit in place of the ${without[0]}. Press Build it again to do that.`;
  }
  private async fix() {
    const p = this.here, own = p?.piece.own, box = $<HTMLInputElement>('wrong'), note = box.value.trim(), say = $('piece-say'), { settings } = this.page, { piece } = this;
    if (!own || !note || !this.looker || !this.idle('piece-say')) return;
    const id = this.id, picture = this.pictures.get(JSON.stringify(own)), tell = (text: string) => { if (this.piece === piece) say.textContent = text; };
    await this.run($<HTMLButtonElement>('fix'), say, async signal => {
      tell('Claude is changing it. This can take a minute or two.');
      const next = answer(await this.looker!.look(again(p.piece, own, note, Boolean(picture)), picture, signal)), now = shown(settings)[settings.ids.indexOf(id)];
      if (!next) { tell('Claude didn’t get that. Say it in other words.'); return; }
      if (JSON.stringify(now?.piece.own) !== JSON.stringify(own)) { tell('The room changed meanwhile, so this piece stays as it is.'); return; }
      arrange(settings, [{ id: now!.piece.name, own: next }]);
      if (picture) this.pictures.set(JSON.stringify(shown(settings)[settings.ids.indexOf(id)]!.piece.own), picture);
      this.page.change(id); if (this.piece === piece) box.value = ''; tell('Changed. Undo brings back how it was.');
    });
  }
  private turn() {
    const p = this.here;
    if (!p || !this.idle('piece-say')) return;
    try { arrange(this.page.settings, [{ id: p.piece.name, turn: p.turn + 90 > 180 ? p.turn - 270 : p.turn + 90 }]); this.page.change(this.id); $('piece-say').textContent = ''; }
    catch { $('piece-say').textContent = 'There’s no room to turn it, even with other furniture moved.'; }
  }
}

// The box where someone types a change to their room, on the Claude page only.
import { trouble, type Asker, type Turn } from '../shop/claude.ts';
import { describe, tools, turns, type Context } from '../shop/ask.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
const IDEAS = ['Make the walls dark green', 'Make the rug round', 'Make it cozier'];
interface Page { settings: Settings; ask: Asker; /** Where they stand, and a spot they look at. */ spot(): { at: readonly [number, number]; to: readonly [number, number] }; /** Draws the room again. */ show(): void; /** Saves it, as one step to undo. `about` are the pieces they asked about. */ save(about: number[] | undefined): void; /** Claude started or stopped. */ busy(on: boolean): void; /** Nothing else is changing the room. */ free(): boolean; gone(): void }

export class Ask {
  /** What "it" or "the table" may mean. `tapped` is the piece they tapped since the last wish. */
  readonly context: Context = {};
  private readonly page: Page; private readonly talk: Turn[] = []; private running: AbortController | null = null; private news = ''; private flash = ''; private readonly wish = $<HTMLInputElement>('wish'); private readonly send = $<HTMLButtonElement>('send'); private readonly log = $('talk');
  constructor(page: Page) {
    this.page = page;
    this.wish.oninput = () => this.draw();
    $<HTMLFormElement>('ask-form').onsubmit = e => { e.preventDefault(); if (this.running) this.running.abort(); else void this.run(this.wish.value); };
    const ideas = el('div', '', 'ideas');
    for (const text of IDEAS) { const b = el('button', text); b.type = 'button'; b.onclick = () => void this.run(text); ideas.append(b); }
    this.log.append(ideas);
  }
  /** What the folded box says: that Claude is busy, an answer nobody has seen, or what's typed but not sent. */
  draw() {
    const open = !$('ask').hidden;
    if (open) this.news = '';
    $('ask-now').textContent = this.running ? 'Claude is on it' : this.flash || this.news || this.wish.value.trim() || 'Ask for a change';
    $('ask-open').classList.toggle('new', Boolean(this.running || this.flash || this.news));
  }
  /** Says what an undo did, in the answer's place, or for a moment on the folded box. Claude hears it with the next wish. */
  tell(text: string) {
    this.log.replaceChildren(el('p', text)); this.news = ''; this.talk.push({ role: 'user', content: `(In the page, not to you: ${text})` });
    if ($('ask').hidden) { this.flash = text; setTimeout(() => { if (this.flash === text) { this.flash = ''; this.draw(); } }, 5000); }
    this.draw();
  }
  private async run(text: string) {
    const wish = text.trim().slice(0, 500), { page } = this;
    if (!wish || this.running) return;
    if (!page.free()) { this.log.replaceChildren(el('p', 'Claude is still building your furniture. Ask again when it’s done.')); return; }
    const call = this.running = new AbortController(), one = el('div', '', 'one'), said = el('p', 'Thinking'), { at, to } = page.spot();
    this.wish.value = ''; this.send.textContent = 'Stop'; this.flash = ''; page.busy(true);
    one.append(el('strong', wish), said); this.log.replaceChildren(one); this.draw(); // only the latest shows
    let did = 0, answer = '', over = false;
    const about = this.context.tapped, before = this.context.last;
    try {
      const { text: all } = await page.ask(turns(describe(page.settings, at, to, this.context), this.talk, wish), { signal: call.signal, tools: tools(page.settings, () => { did++; page.show(); said.textContent = 'Changing the room'; }, this.context), onText: ({ text: t }) => { said.textContent = t; } });
      answer = all.trim();
    } catch (e) { const t = trouble(e); answer = [t?.say ?? 'Stopped.', did ? 'What it changed before that is still there.' : ''].filter(Boolean).join(' '); over = Boolean(t?.over); }
    if (this.context.last === before && about != null) this.context.last = [about]; // they tapped it and only asked about it
    this.context.tapped = null;
    this.running = null; this.send.textContent = 'Send'; said.textContent = answer; this.news = answer; this.draw();
    this.talk.push({ role: 'user', content: wish }, { role: 'assistant', content: answer });
    if (did) page.save(this.context.last === before ? undefined : this.context.last);
    page.busy(false);
    if (over) page.gone();
  }
}

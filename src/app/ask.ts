// The box where someone types a change to their room, on the Claude page only.
import { trouble, type Asker, type Turn } from '../shop/claude.ts';
import { describe, tools, turns } from '../shop/ask.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
const IDEAS = ['Make the walls dark green', 'Make the rug round', 'Make it cozier'];
interface Page { settings: Settings; ask: Asker; /** Where they stand, and a spot they look at. */ spot(): { at: readonly [number, number]; to: readonly [number, number] }; /** Draws the room again. */ show(): void; /** Saves it, as one step to undo. Says whether it's different. */ save(): boolean; undo(): void; gone(): void }

export class Ask {
  private readonly page: Page; private readonly talk: Turn[] = []; private running: AbortController | null = null; private news = ''; private readonly wish = $<HTMLInputElement>('wish'); private readonly send = $<HTMLButtonElement>('send'); private readonly log = $('talk');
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
    $('ask-now').textContent = this.running ? 'Claude is on it' : this.news || this.wish.value.trim() || 'Ask for a change';
    $('ask-open').classList.toggle('new', Boolean(this.running || this.news));
  }
  private async run(text: string) {
    const wish = text.trim().slice(0, 500), { page } = this;
    if (!wish || this.running) return;
    const call = this.running = new AbortController(), one = el('div', '', 'one'), said = el('p', 'Thinking'), { at, to } = page.spot();
    this.wish.value = ''; this.send.textContent = 'Stop'; this.log.querySelector('.ideas')?.remove(); this.log.querySelector('.back')?.remove();
    one.append(el('strong', wish), said); this.log.prepend(one); this.draw(); // the newest is next to the box
    let did = 0, answer = '', over = false;
    try {
      const { text: all } = await page.ask(turns(describe(page.settings, at, to), this.talk, wish), { signal: call.signal, tools: tools(page.settings, () => { did++; page.show(); said.textContent = 'Changing the room'; }), onText: ({ text: t }) => { said.textContent = t; } });
      answer = all.trim();
    } catch (e) { const t = trouble(e, true); answer = [t?.say ?? 'Stopped.', did ? 'What it changed before that is still there.' : ''].filter(Boolean).join(' '); over = Boolean(t?.over); }
    this.running = null; this.send.textContent = 'Send'; said.textContent = answer; this.news = answer; this.draw();
    this.talk.push({ role: 'user', content: wish }, { role: 'assistant', content: answer });
    if (page.save() && did) { const b = el('button', 'Undo', 'back'); b.type = 'button'; b.onclick = () => { page.undo(); b.remove(); said.textContent = 'Undone.'; this.talk.push({ role: 'user', content: '(They pressed Undo, so that change is gone.)' }); this.wish.focus(); }; one.append(b); }
    if (over) page.gone();
  }
}

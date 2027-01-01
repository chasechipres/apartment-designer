// Undo, and the list of changes where one can be taken back. In the chat panel, in the list of the room, and Undo next to the folded box.
import type { Change } from './changes.ts';
import type { Keeper } from './settings.ts';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
export const and = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
export class Made {
  /** Claude is changing the room, so nothing else does now. */
  busy = false;
  private readonly keeper: Keeper; private readonly show: () => void; private readonly say: (text: string) => void;
  constructor(keeper: Keeper, show: () => void, say: (text: string) => void) {
    this.keeper = keeper; this.show = show; this.say = say;
    for (const b of document.querySelectorAll<HTMLElement>('.undo')) b.onclick = () => { const what = keeper.undo(); show(); say(what ? `Undone: ${what}.` : 'Undone.'); };
    for (const b of document.querySelectorAll<HTMLElement>('.more')) b.onclick = () => { const list = b.closest('.made')!.querySelector('ul')!; list.hidden = !list.hidden; b.setAttribute('aria-expanded', String(!list.hidden)); };
  }
  draw() {
    const { keeper } = this, all = keeper.changes, n = all.length;
    for (const b of document.querySelectorAll<HTMLButtonElement>('.undo')) b.disabled = this.busy || !keeper.canUndo;
    for (const box of document.querySelectorAll('.made')) {
      const more = box.querySelector<HTMLButtonElement>('.more')!, list = box.querySelector('ul')!, at = list.contains(document.activeElement) ? [...list.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement) : -1;
      more.hidden = !n; more.querySelector('span')!.textContent = `${n} ${n === 1 ? 'change' : 'changes'}`;
      if (!n) { list.hidden = true; more.setAttribute('aria-expanded', 'false'); }
      list.replaceChildren(...all.map(c => this.line(c)));
      if (at >= 0) (list.querySelectorAll('button')[Math.min(at, n - 1)] ?? box.querySelector<HTMLElement>('.undo'))?.focus({ preventScroll: true });
    }
  }
  private line(c: Change) {
    const li = el('li'), b = el('button', 'Take back');
    b.type = 'button'; b.disabled = this.busy; b.setAttribute('aria-label', `Take back: ${c.name}`);
    b.onclick = () => {
      try { const moved = this.keeper.takeBack(c); this.show(); this.say(`Taken back: ${c.name}.${moved.length ? ` To make that fit, the ${and(moved)} moved.` : ''}`); }
      catch (e) { this.say(`${e instanceof Error ? e.message : 'That didn’t work'}, so “${c.name}” stays.`); }
    };
    li.append(el('span', c.name), b);
    return li;
  }
}

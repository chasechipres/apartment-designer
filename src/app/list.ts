// Everything in the room on one list: what's picked, what it costs, and what's left of the budget.
import { dollars, parseBudget, share, sum } from '../shop/budget.ts';
import { drawn } from './mine.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };

export class List {
  private readonly settings: Settings; private readonly open: (piece: number) => void; private readonly budget = $<HTMLInputElement>('budget');
  constructor(settings: Settings, open: (piece: number) => void, changed: () => void) {
    this.settings = settings; this.open = open;
    this.budget.onchange = () => {
      const text = this.budget.value.trim(), n = parseBudget(text), bad = Boolean(text) && n === null;
      $('budget-bad').hidden = !bad; this.budget.setAttribute('aria-invalid', String(bad));
      if (bad) return;
      settings.budget = n; this.budget.value = n === null ? '' : dollars(n); changed();
    };
    this.budget.onkeydown = e => { if (e.key === 'Enter') this.budget.blur(); };
    this.draw();
  }
  draw() {
    const { picks, budget } = this.settings, layout = drawn(this.settings), { spent, unpriced, left } = sum(picks, budget);
    if (document.activeElement !== this.budget) this.budget.value = budget === null ? '' : dollars(budget);
    $('total').textContent = budget === null ? (picks.size ? `${dollars(spent)} so far` : 'Set a budget') : `${dollars(spent)} of ${dollars(budget)}`;
    $('total').classList.toggle('bad', left !== null && left < 0);
    $('sum').textContent = !picks.size ? 'Nothing picked yet. Tap a piece to search for one like it.' : [left === null ? `${dollars(spent)} so far.` : left < 0 ? `${dollars(-left)} over your budget.` : `${dollars(left)} left.`, unpriced ? `${unpriced} ${unpriced === 1 ? 'pick has' : 'picks have'} no listed price.` : '', 'Prices are from when you picked them.'].filter(Boolean).join(' ');
    $('things').replaceChildren(...layout.flatMap((p, i) => {
      if (!p) return [];
      const li = el('li'), b = el('button') as HTMLButtonElement, f = picks.get(i), about = share(i, layout, picks, budget);
      b.type = 'button'; b.onclick = () => this.open(i);
      b.append(el('strong', p.piece.name), el('span', f ? (f.price === null ? 'No price' : dollars(f.price)) : about === null ? 'Not picked' : `About ${dollars(about)}`, f ? '' : 'quiet'));
      if (f) b.append(el('small', f.url === null ? 'With the price and size you typed' : `${f.name}, ${f.shop}`));
      li.append(b);
      return li;
    }));
  }
}

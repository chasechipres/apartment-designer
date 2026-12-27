// Everything in the room on one list: what's picked, what it costs, and what's left of the budget.
import type { Placed } from '../plan/types.ts';
import { dollars, parseBudget, share, sum } from '../shop/budget.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };

export class List {
  private readonly settings: Settings; private readonly layout: Placed[]; private readonly open: (piece: number) => void; private readonly budget = $<HTMLInputElement>('budget');
  constructor(settings: Settings, layout: Placed[], open: (piece: number) => void, changed: () => void) {
    this.settings = settings; this.layout = layout; this.open = open;
    this.budget.value = settings.budget === null ? '' : dollars(settings.budget);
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
    const { picks, budget } = this.settings, { spent, unpriced, left } = sum(picks, budget);
    $('total').textContent = budget === null ? (picks.size ? `${dollars(spent)} so far` : 'Set a budget') : `${dollars(spent)} of ${dollars(budget)}`;
    $('total').classList.toggle('bad', left !== null && left < 0);
    $('sum').textContent = !picks.size ? 'Nothing picked yet. Tap a piece to find one to buy.' : [left === null ? `${dollars(spent)} so far.` : left < 0 ? `${dollars(-left)} over your budget.` : `${dollars(left)} left.`, unpriced ? `${unpriced} ${unpriced === 1 ? 'pick has' : 'picks have'} no listed price.` : '', 'Prices are from when you found them.'].filter(Boolean).join(' ');
    $('things').replaceChildren(...this.layout.map(({ piece }, i) => {
      const li = el('li'), b = el('button') as HTMLButtonElement, f = picks.get(i), about = share(i, this.layout, picks, budget);
      b.type = 'button'; b.onclick = () => this.open(i);
      b.append(el('strong', piece.name), el('span', f ? (f.price === null ? 'No price' : dollars(f.price)) : about === null ? 'Not picked' : `About ${dollars(about)}`, f ? '' : 'quiet'));
      if (f) b.append(el('small', `${f.name}, ${f.shop}`));
      li.append(b);
      return li;
    }));
  }
}

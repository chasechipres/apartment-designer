// The buying part of the panel for a piece: pick shops, have Claude search, and open what came back.
import type { Piece } from '../plan/types.ts';
import type { StyleId } from '../scene/styles.ts';
import { searcher, trouble } from '../shop/claude.ts';
import { amazonSearch, finds, question, type Filter, type Find } from '../shop/links.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export class Shop {
  private readonly find = $<HTMLButtonElement>('find'); private readonly list = $('finds'); private readonly note = $('note'); private readonly own = $<HTMLAnchorElement>('own'); private readonly live = $('live');
  private readonly kept = new Map<string, Find[]>(); private filter: Filter = 'amazon'; private piece: Piece | null = null; private style: StyleId = 'japandi'; private running: AbortController | null = null; private search: Awaited<ReturnType<typeof searcher>> = null;
  constructor() {
    for (const b of document.querySelectorAll<HTMLButtonElement>('#filter button')) b.onclick = () => { this.filter = b.value as Filter; this.show(this.piece, this.style); };
    this.find.onclick = () => void this.run();
    void searcher().then(s => { this.search = s; this.live.hidden = !s; });
  }
  private get key() { return `${this.piece?.kind} ${this.style} ${this.filter}`; }
  show(piece: Piece | null, style: StyleId) {
    this.running?.abort(); this.running = null; this.piece = piece; this.style = style;
    if (!piece) return;
    for (const b of document.querySelectorAll<HTMLButtonElement>('#filter button')) b.setAttribute('aria-pressed', String(b.value === this.filter));
    this.own.href = amazonSearch(piece, style);
    this.draw(this.kept.get(this.key));
  }
  private draw(all: Find[] | undefined) {
    this.find.textContent = all ? 'Search again' : 'Find real ones to buy'; this.note.textContent = !all ? '' : all.length ? 'Found by web search just now. Check the size and price at the shop.' : `No product pages came back${this.filter === 'amazon' ? ' from Amazon' : ''}. Search again, or look yourself.`;
    this.list.replaceChildren(...(all ?? []).map(f => {
      const li = document.createElement('li'), a = document.createElement('a'), shop = document.createElement('span');
      a.href = f.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = f.title; shop.textContent = f.shop;
      li.append(a, shop);
      return li;
    }));
  }
  private async run() {
    if (this.running) { this.running.abort(); return; }
    if (!this.search || !this.piece) return;
    const call = this.running = new AbortController(), key = this.key, filter = this.filter;
    this.list.replaceChildren(); this.find.textContent = 'Stop'; this.note.textContent = 'Claude is searching. It can take a minute.';
    try {
      const all = finds(await this.search(question(this.piece, this.style, filter), call.signal), filter);
      this.kept.set(key, all);
      if (this.running === call) this.draw(all);
    } catch (e) {
      if (this.running !== call) return;
      const t = trouble(e);
      this.draw(this.kept.get(key));
      if (t) { this.note.textContent = t.say; if (t.over) this.live.hidden = true; }
    } finally { if (this.running === call) this.running = null; }
  }
}

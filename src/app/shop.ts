// The panel for a piece: find products like it, look through them, and try one in the room.
import type { Coat } from './materials.ts';
import type { Room } from './room.ts';
import type { View } from './view.ts';
import { feetAndInches } from '../plan/scale.ts';
import type { Piece, Placed } from '../plan/types.ts';
import { alone } from '../scene/apartment.ts';
import type { StyleId } from '../scene/styles.ts';
import { searcher, trouble } from '../shop/claude.ts';
import { replace, troubles } from '../shop/fit.ts';
import { coat, matches, question, shopSearch, sized, unsaid, type Found, type Shops } from '../shop/links.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
const size = (p: Pick<Piece, 'w' | 'd' | 'h' | 'kind'>, not: string[] = []) => ([['w', 'wide'], ['d', 'deep'], ...(p.kind === 'rug' ? [] : [['h', 'high']])] as ['w' | 'd' | 'h', string][]).filter(([k]) => !not.includes(k)).map(([k, s]) => `${feetAndInches(p[k])} ${s}`).join(', ');
interface Result { found: Found; now: Placed; bad: string[] }
interface Answer { results: Result[]; dropped: number }

export class Shop {
  private readonly room: Room; private readonly view: View; private readonly first: Placed[]; private readonly kept = new Map<string, Answer>(); private readonly tried = new Map<number, string>();
  private index: number | null = null; private style: StyleId = 'japandi'; private shops: Shops; private running: AbortController | null = null; private search: Awaited<ReturnType<typeof searcher>> = null;
  private readonly find = $<HTMLButtonElement>('find'); private readonly own = $<HTMLAnchorElement>('own'); private readonly row = $('row'); private readonly note = $('note'); private readonly buy = $<HTMLAnchorElement>('buy');

  constructor(room: Room, view: View, shops: Shops) {
    this.room = room; this.view = view; this.shops = shops; this.first = room.home.layout;
    this.find.onclick = () => void this.run();
    this.row.addEventListener('keydown', e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], all = [...this.row.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (step && i >= 0) { e.preventDefault(); all[i + step]?.focus(); all[i + step]?.scrollIntoView({ inline: 'center', block: 'nearest' }); } });
    void searcher().then(s => { this.search = s; this.draw(); });
  }
  private get key() { return `${this.index} ${this.style} ${this.shops}`; }
  use(shops: Shops) { this.shops = shops; this.halt(); this.draw(); }
  setStyle(style: StyleId) { this.style = style; this.halt(); this.draw(); }
  show(index: number | null) { this.halt(); this.index = index; this.draw(); }
  private halt() { this.running?.abort(); this.running = null; }

  private draw() {
    if (this.index === null) return;
    const drawn = this.first[this.index]!.piece, answer = this.kept.get(this.key), chosen = this.tried.get(this.index), pick = answer?.results.find(r => r.found.url === chosen), now = this.room.home.layout[this.index]!.piece;
    $('name').textContent = drawn.name; $('size').textContent = size(now) + (pick && unsaid(drawn, pick.found).length ? ' (not all listed)' : '');
    this.find.hidden = !this.search; this.own.hidden = Boolean(this.search) && !answer; this.own.href = shopSearch(drawn, this.style, this.shops); const where = this.shops === 'amazon' ? 'Search Amazon' : 'Search all shops'; this.own.textContent = this.search ? `${where} myself` : where;
    this.own.classList.toggle('main', !this.search);
    this.find.textContent = this.running ? 'Stop' : answer ? 'Search again' : this.shops === 'amazon' ? 'Find on Amazon' : 'Find in shops'; this.find.classList.toggle('main', !answer && !this.running);
    this.row.hidden = !answer?.results.length; this.buy.hidden = !pick;
    if (pick) { this.buy.href = pick.found.url; this.buy.textContent = `View at ${pick.found.shop}`; }
    this.note.textContent = this.running ? 'Claude is looking for close matches. It can take a minute.' : !answer ? '' : this.say(answer);
    this.row.replaceChildren(...(answer?.results.length ? [this.card(null, !pick), ...answer.results.map(r => this.card(r, r === pick))] : []));
  }
  private say({ results: r, dropped }: Answer) {
    const left = dropped ? ` I left out ${dropped} that ${dropped === 1 ? 'wasn’t' : 'weren’t'} close enough.` : '';
    return r.length ? `${r.length === 1 ? '1 close match' : `${r.length} close matches`}.${left} Pictures are drawn from each listing, not shop photos. Prices can change.` : `No close matches${this.shops === 'amazon' ? ' on Amazon' : ''}.${left} Search again, or look yourself.`;
  }
  private card(r: Result | null, on: boolean) {
    const drawn = this.first[this.index!]!.piece, index = this.index!, li = el('li'), b = el('button') as HTMLButtonElement, img = document.createElement('img');
    b.type = 'button'; b.setAttribute('aria-pressed', String(on)); img.alt = ''; img.width = 384; img.height = 288;
    const piece = r ? r.now.piece : drawn, paint = (r ? coat(drawn, r.found) : {}) as Coat;
    void this.picture(piece, paint).then(src => { img.src = src; });
    b.append(img);
    if (r) {
      const not = unsaid(drawn, r.found);
      b.append(el('strong', r.found.price === null ? 'No price listed' : `$${r.found.price.toLocaleString('en-US', { minimumFractionDigits: r.found.price % 1 ? 2 : 0 })}`, r.found.price === null ? 'quiet' : ''), el('span', r.found.name), el('small', not.length === (drawn.kind === 'rug' ? 2 : 3) ? 'No size listed' : size(piece, not)));
      if (r.bad.length) b.append(el('small', r.bad[0], 'bad')); else b.append(el('small', not.length ? 'Can’t check the fit' : 'Fits here', not.length ? '' : 'good'));
    } else b.append(el('strong', 'As drawn'), el('span', drawn.name), el('small', size(drawn)));
    b.onclick = () => {
      if (r) { this.tried.set(index, r.found.url); this.room.put(index, r.now, paint); } else { this.tried.delete(index); this.room.put(index, null); }
      const at = this.row.scrollLeft, i = [...this.row.children].indexOf(li);
      this.draw(); this.row.scrollLeft = at; const same = this.row.children[i]; same?.querySelector('button')?.focus({ preventScroll: true }); same?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    };
    li.append(b);
    return li;
  }
  private readonly pictures = new Map<string, Promise<string>>();
  private picture(p: Piece, c: Coat) { const k = JSON.stringify([this.style, p, c]), old = this.pictures.get(k); if (old) return old; const made = this.view.sketch(alone(p), c); this.pictures.set(k, made); return made; }

  private async run() {
    if (this.running) { this.halt(); this.draw(); return; }
    if (!this.search || this.index === null) return;
    const call = this.running = new AbortController(), { index, key, shops, style } = this, old = this.first[index]!, { apartment } = this.room.home;
    this.draw();
    try {
      const { text, sources } = await this.search(question(old.piece, style, shops), call.signal), { found, dropped } = matches(text, sources, old.piece, shops);
      const results = found.map(f => { const now = replace(apartment, old, sized(old.piece, f)); return { found: f, now, bad: troubles(apartment, this.room.home.layout, index, now) }; });
      this.kept.set(key, { results: [...results.filter(r => !r.bad.length), ...results.filter(r => r.bad.length)], dropped }); // what fits comes first
      if (this.running === call) { this.running = null; this.draw(); }
    } catch (e) {
      if (this.running !== call) return;
      this.running = null; const t = trouble(e);
      if (t?.over) this.search = null;
      this.draw(); if (t) this.note.textContent = t.say;
    }
  }
}

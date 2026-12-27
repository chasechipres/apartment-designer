// The panel for a piece: find products like it, look through them, and try one in the room.
import type { Coat } from './materials.ts';
import { drawn as drawnRoom } from './mine.ts';
import type { Room } from './room.ts';
import type { View } from './view.ts';
import { feetAndInches } from '../plan/scale.ts';
import type { Piece, Placed } from '../plan/types.ts';
import { alone } from '../scene/apartment.ts';
import { dollars, share, sum } from '../shop/budget.ts';
import { searcher, trouble } from '../shop/claude.ts';
import { replace, troubles } from '../shop/fit.ts';
import { coat, matches, ownCoat, question, shopSearch, sized, unsaid, type Found } from '../shop/links.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
const size = (p: Pick<Piece, 'w' | 'd' | 'h' | 'kind'>, not: string[] = []) => ([['w', 'wide'], ['d', 'deep'], ...(p.kind === 'rug' ? [] : [['h', 'high']])] as ['w' | 'd' | 'h', string][]).filter(([k]) => !not.includes(k)).map(([k, s]) => `${feetAndInches(p[k])} ${s}`).join(', ');
interface Result { found: Found; now: Placed; bad: string[] }
interface Answer { results: Result[]; /** Nothing matched, so these are the closest there were. */ near: boolean; dropped: number }

export class Shop {
  private readonly room: Room; private readonly view: View; private readonly kept = new Map<string, Answer>(); private readonly settings: Settings; private readonly changed: () => void;
  private index: number | null = null; private running: AbortController | null = null; private search: Awaited<ReturnType<typeof searcher>> = null;
  private readonly find = $<HTMLButtonElement>('find'); private readonly own = $<HTMLAnchorElement>('own'); private readonly row = $('row'); private readonly note = $('note'); private readonly buy = $<HTMLAnchorElement>('buy');

  /** `changed` runs when a pick does. */
  constructor(room: Room, view: View, settings: Settings, changed: () => void) {
    this.room = room; this.view = view; this.settings = settings; this.changed = changed;
    this.find.onclick = () => void this.run();
    this.row.addEventListener('keydown', e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], all = [...this.row.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (step && i >= 0) { e.preventDefault(); all[i + step]?.focus(); all[i + step]?.scrollIntoView({ inline: 'center', block: 'nearest' }); } });
    void searcher().then(s => { this.search = s; this.draw(); });
  }
  private get first() { return drawnRoom(this.settings); }
  private get key() { const { style, shops, colors } = this.settings, p = this.first[this.index!]!; return JSON.stringify([this.index, style, shops, colors, p.piece]); }
  /** After a new style, color, shop setting or budget. */
  update() { this.halt(); this.draw(); }
  private result(index: number, found: Found): Result { const { apartment, layout } = this.room.home, old = this.first[index]!, now = replace(apartment, old, sized(old.piece, found)), there = layout.flatMap((p, i) => p && i !== index ? [p] : []), before = layout[index] ?? old; return { found, now, bad: troubles(apartment, [before, ...there], 0, now) }; }
  show(index: number | null) { this.halt(); this.index = index; this.draw(); }
  private halt() { this.running?.abort(); this.running = null; }

  private draw() {
    if (this.index === null) return;
    const { style, shops, colors, picks, budget } = this.settings, drawn = this.first[this.index]!.piece, answer = this.kept.get(this.key), mine = picks.get(this.index), pick = mine && (answer?.results.find(r => r.found.url === mine.url) ?? this.result(this.index, mine)), about = share(this.index, this.first, picks, budget), now = this.room.home.layout[this.index]!.piece;
    $('name').textContent = drawn.name; $('size').textContent = size(now) + (pick && unsaid(drawn, pick.found).length ? ' (not all listed)' : '');
    this.find.hidden = !this.search; this.own.hidden = Boolean(this.search) && !answer; this.own.href = shopSearch(drawn, style, shops, colors); const where = shops === 'amazon' ? 'Search Amazon' : 'Search all shops'; this.own.textContent = this.search ? `${where} myself` : where;
    this.own.classList.toggle('main', !this.search);
    this.find.textContent = this.running ? 'Stop' : answer ? 'Search again' : shops === 'amazon' ? 'Find on Amazon' : 'Find in shops'; this.find.classList.toggle('main', !answer && !this.running && !pick);
    const all = [...(pick && !answer?.results.includes(pick) ? [pick] : []), ...answer?.results ?? []];
    this.row.hidden = !all.length; this.buy.hidden = !pick;
    if (pick) { this.buy.href = pick.found.url; this.buy.textContent = `View at ${pick.found.shop}`; }
    this.note.textContent = this.running ? 'Claude is looking for close matches. It can take a minute.' : answer ? this.say(answer) : pick ? 'You picked this one earlier. Check the price at the shop.' : about === null ? '' : `Your budget leaves about ${dollars(about)} for this.`;
    this.row.replaceChildren(...(all.length ? [this.card(null, !pick), ...all.map(r => this.card(r, r === pick))] : []));
  }
  private say({ results: r, near, dropped }: Answer) {
    const left = dropped ? ` I left out ${dropped} that ${dropped === 1 ? 'wasn’t' : 'weren’t'} close enough.` : '';
    if (near && r.length) return `Nothing matched closely${this.settings.shops === 'amazon' ? ' on Amazon' : ''}. ${r.length === 1 ? 'This is the closest real one' : `These are the ${r.length} closest real ones`}, and each says how it differs. Pictures are drawn from each listing, not shop photos. Prices can change.`;
    return r.length ? `${r.length === 1 ? '1 close match' : `${r.length} close matches`}.${left} Pictures are drawn from each listing, not shop photos. Prices can change.` : `Claude looked twice and found nothing to show${this.settings.shops === 'amazon' ? ' on Amazon. All shops, in the settings, looks wider' : ''}. ${this.settings.shops === 'amazon' ? 'Search Amazon myself' : 'Search all shops myself'} opens a search with simpler words.`;
  }
  private card(r: Result | null, on: boolean) {
    const { picks, budget } = this.settings, drawn = this.first[this.index!]!.piece, index = this.index!, li = el('li'), b = el('button') as HTMLButtonElement, img = document.createElement('img');
    b.type = 'button'; b.setAttribute('aria-pressed', String(on)); img.alt = ''; img.width = 384; img.height = 288;
    const piece = r ? r.now.piece : drawn, paint = (r ? coat(drawn, r.found) : ownCoat(drawn)) as Coat;
    void this.picture(piece, paint).then(src => { img.src = src; });
    b.append(img);
    if (r) {
      const not = unsaid(drawn, r.found);
      b.append(el('strong', r.found.price === null ? 'No price listed' : dollars(r.found.price), r.found.price === null ? 'quiet' : ''), el('span', r.found.name), el('small', not.length === (drawn.kind === 'rug' ? 2 : 3) ? 'No size listed' : size(piece, not)));
      if (r.found.differs) b.append(el('small', r.found.differs[0]!.toUpperCase() + r.found.differs.slice(1)));
      if (r.bad.length) b.append(el('small', r.bad[0], 'bad')); else b.append(el('small', not.length ? 'Can’t check the fit' : 'Fits here', not.length ? '' : 'good'));
      const left = sum(new Map([...picks].filter(([i]) => i !== index)), budget).left;
      if (left !== null && r.found.price !== null && r.found.price > left) b.append(el('small', `${dollars(r.found.price - left)} over your budget`, 'bad'));
    } else b.append(el('strong', 'As drawn'), el('span', drawn.name), el('small', size(drawn)));
    b.onclick = () => {
      if (r) picks.set(index, r.found); else picks.delete(index);
      this.changed();
      const at = this.row.scrollLeft, i = [...this.row.children].indexOf(li);
      this.draw(); this.row.scrollLeft = at; const same = this.row.children[i]; same?.querySelector('button')?.focus({ preventScroll: true }); same?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    };
    li.append(b);
    return li;
  }
  private readonly pictures = new Map<string, Promise<string>>();
  private picture(p: Piece, c: Coat) { const k = JSON.stringify([this.settings.style, this.settings.colors, p, c]), old = this.pictures.get(k); if (old) return old; const made = this.view.sketch(alone(p), c); this.pictures.set(k, made); return made; }

  private async run() {
    if (this.running) { this.halt(); this.draw(); return; }
    if (!this.search || this.index === null) return;
    const call = this.running = new AbortController(), { index, key } = this, { shops, style, colors, picks, budget } = this.settings, old = this.first[index]!;
    this.draw();
    try {
      const look = async (closest: boolean) => { const { text, sources } = await this.search!(question(old.piece, style, shops, colors, share(index, this.first, picks, budget), closest), call.signal); return matches(text, sources, old.piece, shops); };
      let { found, near, dropped } = await look(false);
      if (!found.length && !near.length && this.running === call) { this.note.textContent = 'No close match yet. Looking again with simpler words.'; const more = await look(true); near = [...more.found, ...more.near]; dropped += more.dropped; }
      const results = (found.length ? found : near).map(f => this.result(index, f));
      this.kept.set(key, { results: [...results.filter(r => !r.bad.length), ...results.filter(r => r.bad.length)], near: !found.length, dropped }); // what fits comes first
      if (this.running === call) { this.running = null; this.draw(); }
    } catch (e) {
      if (this.running !== call) return;
      this.running = null; const t = trouble(e);
      if (t?.over) this.search = null;
      this.draw(); if (t) this.note.textContent = t.say;
    }
  }
}

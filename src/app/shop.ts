// The panel for a piece: search for one like it at a shop, then type in what was found, and it takes the piece's place at its real size.
import { drawn as drawnRoom } from './mine.ts';
import type { Room } from './room.ts';
import type { Settings } from './settings.ts';
import { feetAndInches } from '../plan/scale.ts';
import type { Piece } from '../plan/types.ts';
import { dollars, share, sum } from '../shop/budget.ts';
import { troubles } from '../shop/fit.ts';
import { amazon, range, typed, unsaid, wayfair, words } from '../shop/links.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const size = (p: Pick<Piece, 'w' | 'd' | 'h' | 'kind'>) => ([['w', 'wide'], ['d', 'deep'], ...(p.kind === 'rug' ? [] : [['h', 'high']])] as ['w' | 'd' | 'h', string][]).map(([k, s]) => `${feetAndInches(p[k])} ${s}`).join(', ');
const FIELDS = ['price', 'w', 'd', 'h'] as const;

export class Shop {
  private readonly room: Room; private readonly settings: Settings; private readonly changed: () => void; private index: number | null = null; private filled = '';
  private readonly fields = Object.fromEntries(FIELDS.map(k => [k, $<HTMLInputElement>(`own-${k}`)])) as Record<typeof FIELDS[number], HTMLInputElement>;
  private readonly wrong = $('own-bad'); private readonly buy = $<HTMLAnchorElement>('buy');

  /** `changed` runs when a pick does. */
  constructor(room: Room, settings: Settings, changed: () => void) {
    this.room = room; this.settings = settings; this.changed = changed;
    $<HTMLFormElement>('own').onsubmit = e => { e.preventDefault(); this.put(); };
    $('as-drawn').onclick = () => { this.settings.picks.delete(this.index!); this.changed(); $('put').focus(); };
  }
  show(index: number | null) { this.index = index; this.filled = ''; this.draw(); }
  /** After a new style, color or budget. */
  update() { this.draw(); }

  private put() {
    const { fields: f } = this, found = typed(drawnRoom(this.settings)[this.index!]!.piece, { price: f.price.value, w: f.w.value, d: f.d.value, h: f.h.value }), bad = 'wrong' in found ? found : null;
    this.complain(bad?.say ?? '', bad?.wrong);
    if (bad) { f[bad.wrong].focus(); return; }
    this.settings.picks.set(this.index!, found as Exclude<typeof found, { wrong: unknown }>); this.changed(); $('put').focus(); // so a phone puts its keyboard away and shows the room
  }
  private complain(say: string, at?: typeof FIELDS[number]) { this.wrong.textContent = say; for (const k of FIELDS) this.fields[k].setAttribute('aria-invalid', String(k === at)); }

  private draw() {
    const i = this.index;
    if (i === null) return;
    const { style, colors, picks, budget } = this.settings, first = drawnRoom(this.settings), drawn = first[i]?.piece, pick = picks.get(i), about = share(i, first, picks, budget), now = this.room.home.layout[i];
    if (!drawn || !now) return;
    const what = words(drawn, style, colors), prices = range(about);
    $('name').textContent = drawn.name; $('size').textContent = size(now.piece) + (pick && unsaid(drawn, pick).length ? ' (not all listed)' : '');
    $<HTMLAnchorElement>('amazon').href = amazon(what, about); $<HTMLAnchorElement>('wayfair').href = wayfair(what);
    $('prices').textContent = prices ? `Your budget leaves about ${dollars(about!)} for this. Amazon opens at ${dollars(prices[0])} to ${dollars(prices[1])}. On Wayfair, set the price there.` : budget === null ? '' : 'Your other picks use up the budget.';
    this.fields.h.parentElement!.hidden = drawn.kind === 'rug';
    const key = JSON.stringify([i, pick]);
    if (key !== this.filled) { this.filled = key; this.complain(''); for (const k of FIELDS) this.fields[k].value = String(pick?.[k] ?? ''); } // so a new color doesn't wipe what they're typing
    this.buy.hidden = !pick?.url; if (pick?.url) { this.buy.href = pick.url; this.buy.textContent = `View at ${pick.shop}`; }
    $('as-drawn').hidden = !pick; $('put').textContent = pick ? 'Change it' : 'Put it in the room';
    this.fits(i, budget, drawn);
  }
  /** Whether what they picked fits the room and the budget. */
  private fits(i: number, budget: number | null, drawn: Piece) {
    const note = $('fits'), { picks } = this.settings, pick = picks.get(i), { apartment, layout } = this.room.home, now = layout[i]!, was = drawnRoom(this.settings)[i]!;
    note.replaceChildren();
    if (!pick) return;
    const say = (text: string, good: boolean) => { const p = document.createElement('p'); p.textContent = text; p.className = good ? 'good' : 'bad'; note.append(p); };
    const bad = troubles(apartment, [was, ...layout.flatMap((p, n) => p && n !== i ? [p] : [])], 0, now), over = -(sum(picks, budget).left ?? 0);
    if (bad.length) say(`${bad.join('. ')}.`, false); else if (!unsaid(drawn, pick).length) say('It fits here.', true);
    if (over > 0) say(`${dollars(over)} over your budget.`, false);
  }
}

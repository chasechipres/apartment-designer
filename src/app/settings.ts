// What someone chose, kept in this browser: shops, style, colors, budget and picks. A browser that keeps nothing starts fresh each time.
import { CHOICES, PARTS, type Colors } from '../scene/colors.ts';
import { STYLE_ORDER } from '../scene/home.ts';
import type { StyleId } from '../scene/styles.ts';
import { revive, type Found, type Shops } from '../shop/links.ts';

export interface Settings { shops: Shops; style: StyleId; colors: Colors; budget: number | null; picks: Map<number, Found> }
const KEY = 'apartment-designer settings';
export function load(pieces: number): Settings {
  let s: Record<string, unknown> = {};
  try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>; } catch { /* starts fresh */ }
  const colors = (s.colors ?? {}) as Record<string, unknown>, picks = (Array.isArray(s.picks) ? s.picks : []) as [number, unknown][];
  return {
    shops: s.shops === 'any' ? 'any' : 'amazon', style: STYLE_ORDER.find(id => id === s.style) ?? STYLE_ORDER[0]!, budget: typeof s.budget === 'number' && s.budget > 0 ? s.budget : null,
    colors: Object.fromEntries(PARTS.flatMap(p => { const c = CHOICES[p].of.find(o => o.name === colors[p]); return c ? [[p, c.name]] : []; })),
    picks: new Map(picks.flatMap(e => { const found = Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < pieces ? revive(e[1]) : null; return found ? [[e[0], found] as const] : []; })),
  };
}
export function save(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, picks: [...s.picks] })); } catch { /* it still holds until the page closes */ } }

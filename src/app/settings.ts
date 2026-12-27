// Choices for the whole app, kept in this browser. A browser that keeps nothing starts with the usual ones each time.
import type { Shops } from '../shop/links.ts';

export interface Settings { shops: Shops }
const KEY = 'apartment-designer settings', USUAL: Settings = { shops: 'amazon' };
export function load(): Settings {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>; return { shops: s.shops === 'any' ? 'any' : USUAL.shops }; } catch { return { ...USUAL }; }
}
export function save(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* it still holds until the page closes */ } }

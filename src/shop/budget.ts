// How far a budget goes. Every piece gets a share, and what a pick costs changes what's left for the others.
import type { PieceKind, Placed } from '../plan/types.ts';
import type { Found } from './links.ts';

/** How much one kind of piece usually costs next to the others, estimates. */
const WEIGHT: Record<PieceKind, number> = { sofa: 30, armchair: 11, coffee: 8, tv: 10, rug: 9, lamp: 4, table: 16, desk: 9, bed: 22, nightstand: 5, dresser: 15, bookcase: 8, sideboard: 14, plant: 3, sectional: 36 };
export type Picks = ReadonlyMap<number, Found>;
export interface Sum { /** What the picks with a price cost. */ spent: number; /** Picks whose listing gave no price. */ unpriced: number; left: number | null }
const cents = (n: number) => Math.round(n * 100) / 100;
export function sum(picks: Picks, budget: number | null): Sum {
  const prices = [...picks.values()].map(f => f.price), spent = cents(prices.reduce<number>((a, p) => a + (p ?? 0), 0));
  return { spent, unpriced: prices.filter(p => p === null).length, left: budget === null ? null : cents(budget - spent) };
}
/** About what to spend on this piece: its share of what the other picks leave. Null without a budget. */
export function share(index: number, layout: (Placed | null)[], picks: Picks, budget: number | null): number | null {
  if (budget === null) return null;
  const others = new Map([...picks].filter(([i]) => i !== index)), left = Math.max(0, sum(others, budget).left!), open = layout.reduce((n, p, i) => n + (!p || others.has(i) ? 0 : WEIGHT[p.piece.kind]), 0), much = left * WEIGHT[layout[index]!.piece.kind] / open;
  return much < 20 ? Math.floor(much) : Math.round(much / 10) * 10;
}
export const dollars = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** Reads a budget as people type it: 3000, $3,000, 3k. Null when it isn't one. */
export function parseBudget(text: string): number | null {
  const m = /^\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?$/i.exec(text.trim()), n = m ? Number(m[1]!.replace(/,/g, '')) * (m[2] ? 1000 : 1) : 0;
  return n >= 1 && n <= 1e6 ? Math.round(n) : null;
}

// What someone chose, kept in this browser: the shops, and their own version of the room with the steps back. A browser that keeps nothing
// starts fresh each time.
import type { Shops } from '../shop/links.ts';
import { fresh, read, write, type Mine } from './mine.ts';

export interface Settings extends Mine { shops: Shops }
const KEY = 'apartment-designer settings', BEFORE = 'apartment-designer before', STEPS = 20;
const get = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const put = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* it still holds until the page closes */ } };

export class Keeper {
  readonly settings: Settings; private readonly before: string[]; private now: string;
  constructor() {
    const s = (get(KEY) ?? {}) as { shops?: unknown }, before = get(BEFORE);
    this.settings = { ...read(s).mine, shops: s.shops === 'any' ? 'any' : 'amazon' };
    this.before = Array.isArray(before) ? before.filter(b => typeof b === 'string').slice(-STEPS) : [];
    this.now = JSON.stringify(write(this.settings));
  }
  /** Saves. If the room is different from last time, that's one step to undo, and this says so. */
  save(): boolean {
    const now = JSON.stringify(write(this.settings)), different = now !== this.now;
    if (different) { this.before.push(this.now); if (this.before.length > STEPS) this.before.shift(); this.now = now; put(BEFORE, this.before); }
    put(KEY, { shops: this.settings.shops, ...write(this.settings) });
    return different;
  }
  get canUndo() { return this.before.length > 0; }
  get isFresh() { return this.now === JSON.stringify(write(fresh())); }
  undo() {
    const last = this.before.pop();
    if (last === undefined) return;
    Object.assign(this.settings, read(JSON.parse(last)).mine);
    this.now = JSON.stringify(write(this.settings)); put(BEFORE, this.before); this.save();
  }
}

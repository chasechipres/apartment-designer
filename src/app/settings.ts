// What someone chose, kept in this browser: the shops, and their own version of the room with the steps back. A browser that keeps nothing
// starts fresh each time.
import type { Shops } from '../shop/links.ts';
import { join, listOf, readList, showing, split, takeBack, type Change } from './changes.ts';
import { fresh, read, write, type Mine } from './mine.ts';

export interface Settings extends Mine { shops: Shops }
const KEY = 'apartment-designer settings', BEFORE = 'apartment-designer before', STEPS = 20;
const get = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const put = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* it still holds until the page closes */ } };

/** One step back: the room and its list of changes before a change, and what that change is called. */
interface Step { room: unknown; list: unknown; what: string }
const step = (v: unknown): Step[] => { // the first version kept only the room, as text
  const s = (typeof v === 'string' ? (() => { try { return { room: JSON.parse(v) as unknown }; } catch { return null; } })() : v) as Partial<Step> | null;
  return s && typeof s === 'object' && s.room && typeof s.room === 'object' ? [{ room: s.room, list: s.list, what: typeof s.what === 'string' ? s.what.slice(0, 120) : '' }] : [];
};
const text = (m: Mine) => JSON.stringify(write(m));
export class Keeper {
  readonly settings: Settings; private readonly before: Step[]; private now: string; private all: Change[];
  constructor() {
    const s = (get(KEY) ?? {}) as { shops?: unknown; changes?: unknown }, before = get(BEFORE), { mine } = read(s);
    this.settings = { ...mine, shops: s.shops === 'any' ? 'any' : 'amazon' };
    this.before = (Array.isArray(before) ? before as unknown[] : []).flatMap(step).slice(-STEPS);
    this.now = text(this.settings); this.all = s.changes === undefined ? listOf(mine) : readList(s.changes);
  }
  /** What's different from the first room, the newest first. */
  get changes() { return showing(this.settings, this.all).reverse(); }
  /**
   * Saves. If the room is different from last time, that's one step to undo, and this says so. `asked` are the pieces the change was about.
   * `list` is for a change that brings its own list, like taking one back.
   */
  save(asked?: string[], list?: Change[], what?: string): boolean {
    const now = text(this.settings), different = now !== this.now;
    if (different) {
      const more = split(read(JSON.parse(this.now)).mine, this.settings, asked), first = more[0]?.name ?? '';
      this.before.push({ room: JSON.parse(this.now), list: this.all, what: what ?? (more.length > 1 ? `${first} and ${more.length - 1} more` : first) });
      if (this.before.length > STEPS) this.before.shift();
      this.all = list ?? join(this.all, more); this.now = now; put(BEFORE, this.before);
    }
    put(KEY, { shops: this.settings.shops, ...write(this.settings), changes: this.all });
    return different;
  }
  /** Saves a whole other room, like one from a code. */
  replace(mine: Mine, what: string) { Object.assign(this.settings, mine); this.save(undefined, listOf(mine), what); }
  get canUndo() { return this.before.length > 0; }
  get isFresh() { return this.now === text(fresh()); }
  /** Goes one step back, and says what that step was. */
  undo(): string {
    const last = this.before.pop();
    if (!last) return '';
    const { mine } = read(last.room);
    Object.assign(this.settings, mine); this.now = text(mine); this.all = last.list === undefined ? listOf(mine) : readList(last.list);
    put(BEFORE, this.before); this.save();
    return last.what;
  }
  /** Takes one change back and leaves the others. Says what else moved, and throws when the room can't fit together without it. */
  takeBack(one: Change): string[] {
    const { mine, list, moved } = takeBack(this.settings, this.all, this.all.find(c => c.name === one.name && JSON.stringify(c.did) === JSON.stringify(one.did)) ?? one);
    Object.assign(this.settings, mine); this.save(undefined, list, `taking back “${one.name}”`);
    return moved;
  }
}

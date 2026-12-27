// Undo, start over, and taking the room to another device as a code. The demo's own address can carry it as a link.
import { fresh, misfits, pack, unpack } from './mine.ts';
import type { Keeper } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export class Carry {
  private readonly keeper: Keeper; private readonly show: () => void; private readonly say = $('carried'); private readonly code = $<HTMLInputElement>('code'); private ready = '';
  constructor(keeper: Keeper, show: () => void) {
    this.keeper = keeper; this.show = show;
    $('undo').onclick = () => { keeper.undo(); show(); this.say.textContent = 'Undone.'; };
    $('reset').onclick = () => { Object.assign(keeper.settings, fresh()); show(); this.say.textContent = 'This is the room as it was at first. Undo brings yours back.'; };
    $('copy').onclick = () => { // the code is ready before the press, since a browser only lets a press copy
      navigator.clipboard.writeText(this.ready).then(() => { this.say.textContent = `Copied. ${window.claude ? 'Open this page on your other device and paste it there.' : 'Open the link on your other device, or paste it there.'}`; })
        .catch(() => { this.code.value = this.ready; this.code.focus(); this.code.select(); this.say.textContent = 'This browser won’t copy by itself. Copy it from the box above.'; });
    };
    $<HTMLFormElement>('code-form').onsubmit = e => { e.preventDefault(); if (this.code.value.trim()) void this.open(this.code.value, 'Opened.').then(ok => { if (ok) this.code.value = ''; }); };
  }
  /** After any change to the room. */
  draw() {
    $<HTMLButtonElement>('undo').disabled = !this.keeper.canUndo; $<HTMLButtonElement>('reset').disabled = this.keeper.isFresh;
    void pack(this.keeper.settings).then(code => { this.ready = window.claude ? code : `${location.href.replace(/#.*/, '')}#room=${code}`; });
  }
  /** Puts the room from a code in place of this visitor's. */
  async open(text: string, hello: string): Promise<boolean> {
    try {
      const { mine, dropped } = await unpack(text);
      Object.assign(this.keeper.settings, mine); this.show();
      const bad = misfits(mine);
      this.say.textContent = [hello, dropped ? `${dropped} ${dropped === 1 ? 'thing in it wasn’t' : 'things in it weren’t'} right and ${dropped === 1 ? 'was' : 'were'} left out.` : '', bad.length ? `Check the fit of ${bad.join(' and ').toLowerCase()}.` : '', 'Undo brings back what you had.'].filter(Boolean).join(' ');
      return true;
    } catch (e) { this.say.textContent = e instanceof Error ? e.message : 'That code didn’t work.'; return false; }
  }
  /** The demo opens on the room in its address, once. */
  async fromLink(): Promise<boolean> {
    if (!location.hash.startsWith('#room=')) return false;
    const text = location.hash;
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays as it is */ }
    return this.open(text, 'This is the room from the link.');
  }
}

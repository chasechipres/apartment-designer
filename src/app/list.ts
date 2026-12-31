// Everything in the room on one list, to open a piece without finding it in the room.
import { sizeOf } from '../plan/scale.ts';
import { shown, type Mine } from './mine.ts';

const el = (tag: string, text: string) => { const e = document.createElement(tag); e.textContent = text; return e; };

export class List {
  private readonly settings: Mine; private readonly open: (piece: number) => void;
  constructor(settings: Mine, open: (piece: number) => void) { this.settings = settings; this.open = open; this.draw(); }
  draw() {
    document.getElementById('things')!.replaceChildren(...shown(this.settings).flatMap((p, i) => {
      if (!p) return [];
      const li = el('li', ''), b = el('button', '') as HTMLButtonElement;
      b.type = 'button'; b.onclick = () => this.open(i);
      b.append(el('strong', p.piece.name), el('small', sizeOf(p.piece)));
      li.append(b);
      return li;
    }));
  }
}

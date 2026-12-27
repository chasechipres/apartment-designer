// The colors panel: a row of swatches for the walls, the sofa, the wood and the pillows.
import { CHOICES, PARTS, type Colors, type Part } from '../scene/colors.ts';
import { STYLES, type StyleId } from '../scene/styles.ts';

const css = (paint: string | [string, string]) => typeof paint === 'string' ? paint : `linear-gradient(100deg,${paint[0]} 55%,${paint[1]} 55%)`;
export class Palette {
  private readonly rows = document.getElementById('rows')!; private readonly pick: (part: Part, name: string | undefined) => void;
  constructor(pick: (part: Part, name: string | undefined) => void) { this.pick = pick; }
  draw(style: StyleId, colors: Colors) {
    const at = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
    this.rows.replaceChildren(...PARTS.map(part => {
      const own = STYLES[style].paint[part], set = document.createElement('fieldset'), legend = document.createElement('legend'), line = document.createElement('div'), chosen = colors[part];
      legend.append(CHOICES[part].title, Object.assign(document.createElement('span'), { textContent: chosen ?? `${STYLES[style].name} color` }));
      for (const c of [undefined, ...CHOICES[part].of.filter(c => css(c.paint) !== css(own))]) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.key = `${part} ${c?.name ?? ''}`; b.setAttribute('aria-pressed', String(chosen === c?.name)); b.setAttribute('aria-label', c?.name ?? `${STYLES[style].name} color`); b.title = c?.name ?? `${STYLES[style].name} color`;
        b.append(Object.assign(document.createElement('i'), { style: `background:${css(c?.paint ?? own)}` }));
        b.onclick = () => this.pick(part, c?.name);
        line.append(b);
      }
      set.append(legend, line);
      return set;
    }));
    if (at) this.rows.querySelector<HTMLElement>(`[data-key="${at}"]`)?.focus({ preventScroll: true });
  }
}

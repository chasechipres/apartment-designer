// Decor styles: the colors every material takes, and what the picture on the wall shows.
export type MaterialName = 'wood' | 'floor' | 'wall' | 'ceiling' | 'trim' | 'fabric' | 'fabric2' | 'accent' | 'throw' | 'rug' | 'sheet' | 'duvet' | 'curtain' | 'ceramic'
  | 'dark' | 'metal' | 'leaf' | 'stem' | 'soil' | 'paper' | 'screen' | 'lantern' | 'counter' | 'steel' | 'white' | 'tile' | 'art' | 'book0' | 'book1' | 'book2' | 'book3';
export type StyleId = 'japandi' | 'midcentury' | 'scandinavian';
export interface Style {
  id: StyleId; name: string; colors: string; swatches: string[]; art: string;
  /** One color, or the light and the dark of a grain. */
  paint: Record<MaterialName, string | [light: string, dark: string]>;
}
const common = { ceiling: '#F6F4EF', trim: '#F4F1EA', sheet: '#F1EEE7', curtain: '#F2EDE3', stem: '#7A6A4C', soil: '#3B2E22', paper: '#EFEAE0', screen: '#0C0D0E', lantern: '#F7EEDC',
  counter: '#ECEAE5', steel: '#C7CACB', white: '#F6F6F4', tile: '#DADDDB', art: '#FFFFFF' } as const;

export const STYLES: Record<StyleId, Style> = {
  japandi: {
    id: 'japandi', name: 'Japandi', colors: 'Ash, oat, moss, ink', swatches: ['#D9B98C', '#D8CFBF', '#4A5043', '#2A2724'], art: 'ink',
    paint: { ...common, wood: ['#D9B98C', '#B98F5E'], floor: ['#CFAF86', '#A98459'], wall: '#ECE7DD', fabric: '#D8CFBF', fabric2: '#B9B09E', accent: '#4A5043', throw: '#6E7763', rug: '#DDD3C1',
      duvet: '#D8CFBF', ceramic: '#E9E2D4', dark: '#2A2724', metal: '#26241F', leaf: '#56713F', book0: '#E5DCC9', book1: '#C9B99C', book2: '#3C4038', book3: '#8C8672' },
  },
  midcentury: {
    id: 'midcentury', name: 'Mid-century', colors: 'Pear, walnut, oxblood, brass', swatches: ['#CBC588', '#8A5A3C', '#7C2A33', '#C08A2E'], art: 'shapes',
    paint: { ...common, wood: ['#9C6A47', '#66422B'], floor: ['#C6A681', '#A17E58'], wall: '#CBC588', fabric: '#4A4E51', fabric2: '#7C2A33', accent: '#C08A2E', throw: '#D8CBA8', rug: '#E2D8BD',
      duvet: '#E6DFCB', ceramic: '#D9A441', dark: '#25221C', metal: '#A8813F', leaf: '#3F6136', book0: '#7A2430', book1: '#D9A441', book2: '#2F4B57', book3: '#E9DFC6' },
  },
  scandinavian: {
    id: 'scandinavian', name: 'Scandinavian', colors: 'Birch, white, sky', swatches: ['#EAD6B2', '#F3F3F0', '#5E94B8', '#22262A'], art: 'sky',
    paint: { ...common, wood: ['#EAD6B2', '#D2B688'], floor: ['#E4D3B6', '#C9B28D'], wall: '#F3F3F0', fabric: '#C9CDD0', fabric2: '#8FB4CC', accent: '#5E94B8', throw: '#F0EDE6', rug: '#F0EEE8',
      duvet: '#C9CDD0', ceramic: '#FFFFFF', dark: '#22262A', metal: '#22262A', leaf: '#5E8050', book0: '#FFFFFF', book1: '#8FB4CC', book2: '#22262A', book3: '#E4D3B6' },
  },
};
const channel = (v: number) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
/** A color as light sees it: linear red, green and blue. */
export function linear(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [channel(n >> 16), channel(n >> 8 & 255), channel(n & 255)];
}
/** What share of light a material sends back, for the bounce. Grain counts as the middle of its two colors. */
export function albedo(style: Style, m: MaterialName, instead: Partial<Style['paint']> = {}): [number, number, number] {
  const c = instead[m] ?? style.paint[m];
  if (typeof c === 'string') return linear(c);
  const a = linear(c[0]), b = linear(c[1]);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}

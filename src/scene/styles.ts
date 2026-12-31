// Decor styles: the colors every material takes, the light outside and in the lamps, and what the picture on the wall shows.
export type MaterialName = 'wood' | 'floor' | 'wall' | 'ceiling' | 'trim' | 'fabric' | 'fabric2' | 'accent' | 'throw' | 'rug' | 'sheet' | 'duvet' | 'curtain' | 'ceramic'
  | 'dark' | 'metal' | 'leaf' | 'stem' | 'soil' | 'paper' | 'screen' | 'lantern' | 'counter' | 'steel' | 'white' | 'tile' | 'art' | 'book0' | 'book1' | 'book2' | 'book3';
export type StyleId = 'japandi' | 'midcentury' | 'scandinavian' | 'coastal' | 'mediterranean' | 'boho' | 'industrial' | 'moody';
export type ArtName = 'ink' | 'shapes' | 'sky' | 'waves' | 'arches' | 'suns' | 'grid' | 'moon';
type Light = [red: number, green: number, blue: number];
/** Amounts are relative: the app sets the exposure. `lamp` is how bright the lamps' paper glows. The sun always stands in the same place, so every style shares its shadows. */
export interface Daylight { sun: Light; sky: Light; ground: Light; lamp: Light }
export interface Style {
  id: StyleId; name: string; colors: string; swatches: string[]; art: ArtName; light: Daylight;
  /** One color, or the light and the dark of a grain. */
  paint: Record<MaterialName, string | [light: string, dark: string]>;
}
const common = { ceiling: '#F6F4EF', trim: '#F4F1EA', sheet: '#F1EEE7', curtain: '#F2EDE3', stem: '#7A6A4C', soil: '#3B2E22', paper: '#EFEAE0', screen: '#0C0D0E', lantern: '#F7EEDC',
  counter: '#ECEAE5', steel: '#C7CACB', white: '#F6F6F4', tile: '#DADDDB', art: '#FFFFFF' } as const;

// All by eye
/** Late afternoon. */
export const AFTERNOON: Daylight = { sun: [11.5, 9.9, 7.9], sky: [.86, .99, 1.16], ground: [.34, .37, .25], lamp: [1.5, 1.05, .6] };
const MORNING: Daylight = { sun: [11.2, 10.7, 10], sky: [.9, 1.08, 1.3], ground: [.36, .4, .32], lamp: [.9, .7, .48] };
const NOON: Daylight = { sun: [16.5, 14.6, 11.8], sky: [.84, 1, 1.22], ground: [.46, .43, .3], lamp: [.9, .66, .42] };
const GOLDEN: Daylight = { sun: [12.6, 9.2, 5.8], sky: [.95, .91, .92], ground: [.38, .32, .2], lamp: [2, 1.3, .66] };
const OVERCAST: Daylight = { sun: [1.6, 1.6, 1.65], sky: [.98, 1.04, 1.12], ground: [.32, .34, .3], lamp: [2.2, 1.45, .78] };
const DUSK: Daylight = { sun: [0, 0, 0], sky: [.2, .26, .44], ground: [.08, .1, .13], lamp: [6, 4, 2.1] };

export const STYLES: Record<StyleId, Style> = {
  japandi: {
    id: 'japandi', name: 'Japandi', colors: 'Ash, oat, moss, ink', swatches: ['#D9B98C', '#D8CFBF', '#4A5043', '#2A2724'], art: 'ink', light: AFTERNOON,
    paint: { ...common, wood: ['#D9B98C', '#B98F5E'], floor: ['#CFAF86', '#A98459'], wall: '#ECE7DD', fabric: '#D8CFBF', fabric2: '#B9B09E', accent: '#4A5043', throw: '#6E7763', rug: '#DDD3C1',
      duvet: '#D8CFBF', ceramic: '#E9E2D4', dark: '#2A2724', metal: '#26241F', leaf: '#56713F', book0: '#E5DCC9', book1: '#C9B99C', book2: '#3C4038', book3: '#8C8672' },
  },
  midcentury: {
    id: 'midcentury', name: 'Mid-century', colors: 'Pear, walnut, oxblood, brass', swatches: ['#CBC588', '#8A5A3C', '#7C2A33', '#C08A2E'], art: 'shapes', light: AFTERNOON,
    paint: { ...common, wood: ['#9C6A47', '#66422B'], floor: ['#C6A681', '#A17E58'], wall: '#CBC588', fabric: '#4A4E51', fabric2: '#7C2A33', accent: '#C08A2E', throw: '#D8CBA8', rug: '#E2D8BD',
      duvet: '#E6DFCB', ceramic: '#D9A441', dark: '#25221C', metal: '#A8813F', leaf: '#3F6136', book0: '#7A2430', book1: '#D9A441', book2: '#2F4B57', book3: '#E9DFC6' },
  },
  scandinavian: {
    id: 'scandinavian', name: 'Scandinavian', colors: 'Birch, white, sky', swatches: ['#EAD6B2', '#F3F3F0', '#5E94B8', '#22262A'], art: 'sky', light: AFTERNOON,
    paint: { ...common, wood: ['#EAD6B2', '#D2B688'], floor: ['#E4D3B6', '#C9B28D'], wall: '#F3F3F0', fabric: '#C9CDD0', fabric2: '#8FB4CC', accent: '#5E94B8', throw: '#F0EDE6', rug: '#F0EEE8',
      duvet: '#C9CDD0', ceramic: '#FFFFFF', dark: '#22262A', metal: '#22262A', leaf: '#5E8050', book0: '#FFFFFF', book1: '#8FB4CC', book2: '#22262A', book3: '#E4D3B6' },
  },
  coastal: {
    id: 'coastal', name: 'Coastal', colors: 'Driftwood, sea glass, navy', swatches: ['#D5C6AE', '#C9DAD8', '#F4F1E8', '#27486B'], art: 'waves', light: MORNING,
    paint: { ...common, wood: ['#D5C6AE', '#AD9A7E'], floor: ['#DCCDB4', '#BBA98C'], wall: '#C9DAD8', fabric: '#F0ECE2', fabric2: '#7FA3AE', accent: '#27486B', throw: '#8FB3B5', rug: '#E4DCC8',
      duvet: '#DCE6E6', ceramic: '#F7F6F1', dark: '#2C3A44', metal: '#8C8F8C', leaf: '#6B8B62', book0: '#27486B', book1: '#F4F1E8', book2: '#8FB3B5', book3: '#D9BF94' },
  },
  mediterranean: {
    id: 'mediterranean', name: 'Mediterranean', colors: 'Lime white, olive, cobalt, clay', swatches: ['#F5EEDF', '#7C7F4B', '#1F4E9C', '#C0673F'], art: 'arches', light: NOON,
    paint: { ...common, wood: ['#A97B50', '#75502F'], floor: ['#CF8A62', '#A5603D'], wall: '#F5EEDF', fabric: '#7B7B5A', fabric2: '#E6D7B8', accent: '#1F4E9C', throw: '#E9DDC2', rug: '#E8DABD',
      duvet: '#F1E9D8', ceramic: '#2F62B0', dark: '#33271D', metal: '#3A2F27', leaf: '#72834F', book0: '#1F4E9C', book1: '#F5EEDF', book2: '#C0673F', book3: '#D9B45F' },
  },
  boho: {
    id: 'boho', name: 'Boho', colors: 'Clay, rust, saffron, teal', swatches: ['#E2BFA9', '#B4532F', '#DDA23A', '#2E6B68'], art: 'suns', light: GOLDEN,
    paint: { ...common, wood: ['#C08E58', '#8F6236'], floor: ['#BE9263', '#936A41'], wall: '#E2BFA9', fabric: '#EADCC3', fabric2: '#2E6B68', accent: '#B4532F', throw: '#DDA23A', rug: '#CBA286',
      duvet: '#E9D3B4', ceramic: '#2E6B68', dark: '#3A261B', metal: '#B08A45', leaf: '#4C7A3C', book0: '#B4532F', book1: '#DDA23A', book2: '#2E6B68', book3: '#EADCC3' },
  },
  industrial: {
    id: 'industrial', name: 'Industrial', colors: 'Concrete, cognac, black steel', swatches: ['#A9A8A4', '#9A5A33', '#5A4636', '#1E1F21'], art: 'grid', light: OVERCAST,
    paint: { ...common, wood: ['#7A5C44', '#4B3627'], floor: ['#8A7763', '#62523F'], wall: '#A9A8A4', fabric: '#80502F', fabric2: '#3E4245', accent: '#1E1F21', throw: '#8E8B84', rug: '#77777A',
      duvet: '#8E8B84', ceramic: '#D3D1CB', dark: '#1E1F21', metal: '#1E1F21', leaf: '#4B6A3E', curtain: '#CFCCC4', book0: '#1E1F21', book1: '#9A5A33', book2: '#C9C6BE', book3: '#5E6A6E' },
  },
  moody: {
    id: 'moody', name: 'Moody', colors: 'Bottle green, walnut, plum, brass', swatches: ['#56766A', '#5A3825', '#6F4350', '#B8883B'], art: 'moon', light: DUSK,
    paint: { ...common, wood: ['#7D543B', '#523422'], floor: ['#7B5A3E', '#533A26'], wall: '#56766A', trim: '#4C6A5F', fabric: '#6F4350', fabric2: '#B8883B', accent: '#B8883B', throw: '#C9B78F', rug: '#8A6A4C',
      duvet: '#4A5E56', curtain: '#8C7A5E', ceramic: '#D8C9A6', dark: '#1D1A17', metal: '#B8883B', leaf: '#3E6440', book0: '#6A2C40', book1: '#B8883B', book2: '#1F3A45', book3: '#D8C9A6' },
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

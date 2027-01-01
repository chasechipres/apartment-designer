// Everything is in inches, measured inside the walls. x goes right, y goes down the plan, as on paper.
export type Point = readonly [x: number, y: number];
export interface Rect { x: number; y: number; w: number; h: number }

export type Wall = 'top' | 'right' | 'bottom' | 'left';
export type RoomKind = 'living' | 'bedroom' | 'kitchen' | 'bath' | 'hall' | 'closet';
export interface Room { id: string; name: string; kind: RoomKind; rect: Rect }

/** A swinging door. `closed` and `open` are unit directions from the hinge. */
export interface Door { id: string; gap: Rect; hinge: Point; closed: Point; open: Point; width: number; entry?: boolean }

export type FixedKind = 'counter' | 'sink' | 'range' | 'fridge' | 'tub' | 'toilet' | 'vanity' | 'washer';
/** Built in. `back` is the wall it stands against, where that matters: left when it isn't said. */
export interface Fixed { kind: FixedKind; rect: Rect; back?: Wall }
export interface Apartment {
  id: string; name: string; width: number; depth: number;
  rooms: Room[]; openings: Rect[]; doors: Door[]; windows: Rect[]; fixed: Fixed[];
}

export type PieceKind = 'sofa' | 'armchair' | 'coffee' | 'tv' | 'rug' | 'lamp' | 'table' | 'desk' | 'bed' | 'nightstand' | 'dresser' | 'bookcase'
  | 'sideboard' | 'plant' | 'sectional';
/** Real size: `w` along its back, `d` front to back, `h` tall. `legs` is how much shorter it gets with the legs off. */
export type Shape = 'round' | 'oval' | 'rectangular';
export interface Piece { kind: PieceKind; name: string; w: number; d: number; h: number; legs?: number; shape?: Shape; /** Its own color, like `dark green #2F4A3A`, in place of the style's. */ color?: string; /** Which end of an L-shaped sofa is the long one, as you face it. */ side?: 'left' | 'right'; /** Someone's own piece, built from a picture or from what they asked for. It's drawn from these parts, and `kind` only says how the room treats it. */ own?: Own }
/** One part of a piece of someone's own: its shape, the letter of its color, and its numbers. `src/own/parts.ts` checks and builds them. */
type P3 = [x: number, y: number, z: number];
export type OwnPart = ['box' | 'soft', color: string, middle: P3, size: P3, turn?: P3] | ['pad' | 'ball', color: string, middle: P3, size: P3] | ['round', color: string, middle: P3, size: P3, top?: number]
  | ['bar', color: string, from: P3, to: P3, thick: number, end?: number] | ['tube', color: string, way: P3[], thick: number] | ['outline', color: string, seen: 'side' | 'front' | 'top', points: [number, number][], from: number, to: number]
  | ['arc', color: string, middle: [x: number, z: number], radius: number, thick: number, from: number, to: number, bottom: number, top: number];
/** A color has a hex, or `theme` for the style's own wood, fabric or metal. */
export interface Own { name: string; like: PieceKind; colors: Record<string, [finish: string, hex: string]>; parts: OwnPart[] }
/** A piece on the plan. x and y are its center, `turn` is clockwise degrees, and 0 has its back to the top of the plan. */
export interface Placed { piece: Piece; x: number; y: number; turn: number }

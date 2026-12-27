import type { Piece, PieceKind, Placed, Rect, Wall } from './types.ts';

/** One size for each piece in the examples. Typical sizes, by eye, not any product's. */
export const PIECES: Record<PieceKind, Piece> = {
  sofa: { kind: 'sofa', name: 'Sofa', w: 88, d: 37, h: 33, legs: 4 },
  armchair: { kind: 'armchair', name: 'Armchair', w: 31, d: 32, h: 31 },
  coffee: { kind: 'coffee', name: 'Coffee table', w: 44, d: 24, h: 16, shape: 'oval' },
  tv: { kind: 'tv', name: 'TV stand', w: 60, d: 16, h: 20 },
  rug: { kind: 'rug', name: 'Rug', w: 120, d: 96, h: .5, shape: 'rectangular' },
  lamp: { kind: 'lamp', name: 'Floor lamp', w: 14, d: 14, h: 60 },
  table: { kind: 'table', name: 'Dining table', w: 42, d: 42, h: 30, shape: 'round' },
  desk: { kind: 'desk', name: 'Desk', w: 55, d: 28, h: 29 },
  bed: { kind: 'bed', name: 'Queen bed', w: 63, d: 84, h: 44 },
  nightstand: { kind: 'nightstand', name: 'Nightstand', w: 20, d: 16, h: 24 },
  dresser: { kind: 'dresser', name: 'Dresser', w: 58, d: 19, h: 32 },
  bookcase: { kind: 'bookcase', name: 'Bookcase', w: 32, d: 12, h: 72 },
  sideboard: { kind: 'sideboard', name: 'Sideboard', w: 72, d: 18, h: 30 },
  plant: { kind: 'plant', name: 'Plant', w: 16, d: 16, h: 48 },
  sectional: { kind: 'sectional', name: 'L-shaped sofa', w: 102, d: 62, h: 33, legs: 4, side: 'left' },
};

/** Puts a piece's back against a wall. `at` is where that wall is, `start` where the piece begins along it. */
export function against(kind: PieceKind, wall: Wall, at: number, start: number): Placed {
  const piece = PIECES[kind], along = start + piece.w / 2, out = piece.d / 2;
  switch (wall) {
    case 'top': return { piece, x: along, y: at + out, turn: 0 };
    case 'right': return { piece, x: at - out, y: along, turn: 90 };
    case 'bottom': return { piece, x: along, y: at - out, turn: 180 };
    case 'left': return { piece, x: at + out, y: along, turn: -90 };
  }
}
export const standing = (kind: PieceKind, x: number, y: number, turn = 0): Placed => ({ piece: PIECES[kind], x, y, turn });
export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

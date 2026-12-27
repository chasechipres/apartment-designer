import { against, rect, standing } from './pieces.ts';
import type { Apartment, Placed } from './types.ts';

// Three invented apartments, furnished. No real home is in here.
export const corner: Apartment = {
  id: 'corner', name: 'Corner one-bed', width: 336, depth: 294,
  rooms: [
    { id: 'living', name: 'Living', kind: 'living', rect: rect(0, 0, 180, 294) }, { id: 'bedroom', name: 'Bedroom', kind: 'bedroom', rect: rect(185, 0, 151, 144) },
    { id: 'hall', name: 'Hall', kind: 'hall', rect: rect(185, 149, 151, 42) }, { id: 'bath', name: 'Bath', kind: 'bath', rect: rect(185, 196, 91, 98) },
    { id: 'closet', name: 'Closet', kind: 'closet', rect: rect(281, 196, 55, 98) }],
  openings: [rect(180, 149, 5, 42)],
  doors: [
    { id: 'bedroom', gap: rect(190, 144, 30, 5), hinge: [190, 144], closed: [1, 0], open: [0, -1], width: 30 },
    { id: 'bath', gap: rect(196, 191, 28, 5), hinge: [196, 196], closed: [1, 0], open: [0, 1], width: 28 },
    { id: 'closet', gap: rect(290, 191, 28, 5), hinge: [318, 196], closed: [-1, 0], open: [0, 1], width: 28 },
    { id: 'entry', gap: rect(336, 152, 8, 36), hinge: [336, 152], closed: [0, 1], open: [-1, 0], width: 36, entry: true }],
  windows: [rect(40, -8, 72, 8), rect(-8, 128, 8, 48), rect(215, -8, 70, 8), rect(55, 294, 40, 8)],
  fixed: [
    { kind: 'fridge', rect: rect(0, 261, 36, 33) }, { kind: 'counter', rect: rect(36, 269, 114, 25) }, { kind: 'sink', rect: rect(60, 272, 30, 18) },
    { kind: 'range', rect: rect(104, 269, 30, 25) }, { kind: 'vanity', rect: rect(185, 226, 21, 30) }, { kind: 'toilet', rect: rect(185, 262, 28, 20) },
    { kind: 'tub', rect: rect(246, 234, 30, 60) }, { kind: 'washer', rect: rect(281, 264, 28, 30) }],
};
export const cornerLayout: Placed[] = [
  standing('rug', 72, 62, -90), against('sofa', 'left', 0, 18), standing('coffee', 65, 62, -90), against('tv', 'right', 180, 32),
  standing('armchair', 103, 127, 160), standing('lamp', 13, 117), standing('plant', 9, 9), against('bookcase', 'top', 0, 142),
  standing('table', 52, 196), against('desk', 'right', 180, 196), against('bed', 'right', 336, 26), against('nightstand', 'right', 336, 6),
  against('nightstand', 'right', 336, 89), against('dresser', 'left', 185, 54)];

/** One room: the living side of the corner one-bed, with its front door where the hall was. The app opens on it. */
export const living: Apartment = {
  id: 'living', name: 'Living room', width: 180, depth: 294, rooms: [corner.rooms[0]!], openings: [],
  doors: [{ id: 'entry', gap: rect(180, 152, 8, 36), hinge: [180, 152], closed: [0, 1], open: [-1, 0], width: 36, entry: true }],
  windows: corner.windows.filter(w => w.x < 180), fixed: corner.fixed.filter(f => f.rect.x < 180).map(f => ({ ...f, back: 'bottom' })),
};
export const livingLayout: Placed[] = cornerLayout.filter(p => p.x < 180);

export const studio: Apartment = {
  id: 'studio', name: 'Long studio', width: 156, depth: 396,
  rooms: [
    { id: 'main', name: 'Studio', kind: 'living', rect: rect(0, 0, 156, 256) }, { id: 'kitchen', name: 'Kitchen', kind: 'kitchen', rect: rect(71, 256, 85, 140) },
    { id: 'closet', name: 'Closet', kind: 'closet', rect: rect(0, 261, 66, 40) }, { id: 'bath', name: 'Bath', kind: 'bath', rect: rect(0, 306, 66, 90) }],
  openings: [rect(8, 256, 50, 5)],
  doors: [
    { id: 'bath', gap: rect(66, 354, 5, 28), hinge: [66, 382], closed: [0, -1], open: [-1, 0], width: 28 },
    { id: 'entry', gap: rect(80, 396, 36, 8), hinge: [80, 396], closed: [1, 0], open: [0, -1], width: 36, entry: true }],
  windows: [rect(24, -8, 108, 8)],
  fixed: [
    { kind: 'fridge', rect: rect(123, 262, 33, 33) }, { kind: 'counter', rect: rect(131, 295, 25, 80) }, { kind: 'sink', rect: rect(135, 300, 18, 28) },
    { kind: 'range', rect: rect(131, 336, 25, 30) }, { kind: 'tub', rect: rect(0, 306, 60, 30) }, { kind: 'toilet', rect: rect(0, 340, 28, 20) },
    { kind: 'vanity', rect: rect(0, 362, 20, 18) }],
};
/** No room for the dining table, the armchair or the sideboard. */
export const studioLayout: Placed[] = [
  standing('rug', 72, 84, -90), against('sofa', 'left', 0, 40), standing('coffee', 65, 84, -90), against('tv', 'right', 156, 54), against('desk', 'top', 0, 96),
  standing('lamp', 13, 26), standing('plant', 9, 9), against('nightstand', 'left', 0, 148), against('bed', 'left', 0, 168), against('nightstand', 'left', 0, 231),
  against('dresser', 'right', 156, 150), against('bookcase', 'right', 156, 216)];

export const topFloor: Apartment = {
  id: 'top', name: 'Top-floor one-bed', width: 288, depth: 330,
  rooms: [
    { id: 'living', name: 'Living', kind: 'living', rect: rect(0, 0, 288, 148) }, { id: 'bedroom', name: 'Bedroom', kind: 'bedroom', rect: rect(0, 153, 144, 148) },
    { id: 'closet', name: 'Closet', kind: 'closet', rect: rect(0, 306, 144, 24) }, { id: 'kitchen', name: 'Kitchen', kind: 'kitchen', rect: rect(149, 153, 139, 79) },
    { id: 'bath', name: 'Bath', kind: 'bath', rect: rect(149, 237, 66, 93) }, { id: 'hall', name: 'Hall', kind: 'hall', rect: rect(220, 237, 68, 93) }],
  openings: [rect(176, 148, 84, 5), rect(222, 232, 38, 5), rect(20, 301, 100, 5)],
  doors: [
    { id: 'bedroom', gap: rect(108, 148, 30, 5), hinge: [138, 153], closed: [-1, 0], open: [0, 1], width: 30 },
    { id: 'bath', gap: rect(215, 292, 5, 28), hinge: [215, 320], closed: [0, -1], open: [-1, 0], width: 28 },
    { id: 'entry', gap: rect(238, 330, 32, 8), hinge: [270, 330], closed: [-1, 0], open: [0, -1], width: 32, entry: true }],
  windows: [rect(44, -8, 84, 8), rect(196, -8, 72, 8), rect(-8, 196, 8, 60)],
  fixed: [
    { kind: 'counter', rect: rect(149, 153, 25, 79) }, { kind: 'sink', rect: rect(153, 160, 18, 28) }, { kind: 'range', rect: rect(149, 196, 25, 30) },
    { kind: 'fridge', rect: rect(255, 153, 33, 36) }, { kind: 'counter', rect: rect(263, 189, 25, 43) }, { kind: 'tub', rect: rect(149, 237, 60, 30) },
    { kind: 'toilet', rect: rect(149, 272, 28, 20) }, { kind: 'vanity', rect: rect(149, 298, 20, 24) }],
};
export const topFloorLayout: Placed[] = [
  standing('rug', 76, 70, 90), against('sofa', 'right', 145, 26), standing('coffee', 80, 70, 90), against('tv', 'left', 0, 40), standing('armchair', 62, 129, 180),
  standing('lamp', 137, 14), standing('plant', 9, 9), against('bookcase', 'top', 0, 152), standing('table', 196, 98), against('desk', 'top', 0, 230),
  against('sideboard', 'right', 288, 58), against('nightstand', 'left', 0, 178), against('bed', 'left', 0, 198), against('nightstand', 'left', 0, 261),
  against('dresser', 'right', 144, 205)];

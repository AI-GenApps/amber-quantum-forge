import type { Seat } from "../../match/seats";
import {
  BASE_INSET,
  BASE_LEFT,
  BASE_LENGTH,
  BASE_RIGHT,
  CENTRE,
  LAYOUT_GAP,
  POCKET_RADIUS,
  POCKETS,
  PUCK_RADIUS,
  PUCKS_PER_SEAT,
  QUEEN_ID,
  SIZE,
  STRIKER_RADIUS,
} from "./constants";
import { radiusOf } from "./table";
import type { Piece } from "./types";

/** The y of a seat's baseline in the world frame. */
export const baselineY = (seat: Seat): number => (seat === "p1" ? SIZE - BASE_INSET : BASE_INSET);

/** World x of the striker for a baseline fraction 0 to 1 (0 is the left end in the world frame). */
export const baselineX = (fraction: number): number => BASE_LEFT + BASE_LENGTH * fraction;

/**
 * The 19 pieces at the start: the queen in the middle and two rings round her, in a hexagonal
 * pattern. Colours alternate by slot; `rotation` (0 or 1) shifts them by one slot, which the seed
 * picks so a seat cannot memorise which neighbour is whose.
 */
export const openingPieces = (rotation: 0 | 1): Piece[] => {
  const d = 2 * PUCK_RADIUS + LAYOUT_GAP;
  const slots: { x: number; y: number }[] = [];
  for (let k = 0; k < 6; k += 1) {
    const angle = (k * Math.PI) / 3 - Math.PI / 2;
    slots.push({ x: CENTRE + d * Math.cos(angle), y: CENTRE + d * Math.sin(angle) });
  }
  for (let j = 0; j < 12; j += 1) {
    const corner = j % 2 === 0;
    const angle = ((corner ? j / 2 : (j - 1) / 2 + 0.5) * Math.PI) / 3 - Math.PI / 2;
    const reach = corner ? 2 * d : d * Math.sqrt(3);
    slots.push({ x: CENTRE + reach * Math.cos(angle), y: CENTRE + reach * Math.sin(angle) });
  }
  const pieces: Piece[] = [
    { id: QUEEN_ID, kind: "queen", owner: null, x: CENTRE, y: CENTRE, vx: 0, vy: 0, down: false },
  ];
  const next = { p1: 1, p2: 1 + PUCKS_PER_SEAT };
  slots.forEach((slot, index) => {
    const ring = index < 6 ? index : index - 6;
    const owner: Seat = (ring + rotation) % 2 === 0 ? "p1" : "p2";
    pieces.push({
      id: next[owner],
      kind: "puck",
      owner,
      x: slot.x,
      y: slot.y,
      vx: 0,
      vy: 0,
      down: false,
    });
    next[owner] += 1;
  });
  return pieces.sort((a, b) => a.id - b.id);
};

const FREE_EPS = 0.01;

const freeAt = (pieces: readonly Piece[], x: number, y: number, radius: number): boolean => {
  const edge = radius + FREE_EPS;
  if (x < edge || x > SIZE - edge || y < edge || y > SIZE - edge) return false;
  if (POCKETS.some((pocket) => Math.hypot(x - pocket.x, y - pocket.y) < POCKET_RADIUS + radius)) {
    return false;
  }
  return pieces.every(
    (p) => p.down || Math.hypot(x - p.x, y - p.y) >= radius + radiusOf(p) + FREE_EPS,
  );
};

/** Where a piece going back to the centre lands: the middle if it is clear, else the nearest clear spot. */
export const centreSpot = (
  pieces: readonly Piece[],
  radius = PUCK_RADIUS,
): { x: number; y: number } => {
  if (freeAt(pieces, CENTRE, CENTRE, radius)) return { x: CENTRE, y: CENTRE };
  const step = 0.7;
  for (let ring = 1; ring < 70; ring += 1) {
    const around = Math.max(8, ring * 6);
    for (let i = 0; i < around; i += 1) {
      const angle = (i / around) * 2 * Math.PI;
      const x = CENTRE + ring * step * Math.cos(angle);
      const y = CENTRE + ring * step * Math.sin(angle);
      if (freeAt(pieces, x, y, radius)) return { x, y };
    }
  }
  return { x: CENTRE, y: CENTRE };
};

/** The pieces with `id` put back on the board at the centre (or the nearest free spot). */
export const returnToCentre = (pieces: readonly Piece[], id: number): Piece[] => {
  const rest = pieces.filter((p) => p.id !== id);
  const piece = pieces.find((p) => p.id === id);
  if (!piece) return [...pieces];
  const spot = centreSpot(rest, radiusOf(piece));
  return pieces.map((p) => (p.id === id ? { ...p, ...spot, vx: 0, vy: 0, down: false } : p));
};

/**
 * The nearest x on the baseline to `x` where the striker clears every piece. The striker cannot
 * sit on top of a puck, so a spot that is blocked slides to the edge of the block.
 */
export const nudgeStriker = (pieces: readonly Piece[], y: number, x: number): number => {
  const target = Math.min(BASE_RIGHT, Math.max(BASE_LEFT, x));
  const blocked = pieces
    .filter((p) => !p.down && Math.abs(p.y - y) < STRIKER_RADIUS + radiusOf(p))
    .map((p) => {
      const reach = STRIKER_RADIUS + radiusOf(p) + FREE_EPS;
      const half = Math.sqrt(reach * reach - (p.y - y) ** 2);
      return { from: p.x - half, to: p.x + half };
    });
  const clear = (candidate: number): boolean =>
    candidate >= BASE_LEFT &&
    candidate <= BASE_RIGHT &&
    blocked.every((b) => candidate <= b.from || candidate >= b.to);
  const options = [target, ...blocked.flatMap((b) => [b.from, b.to])].filter(clear);
  if (options.length === 0) return target;
  return options.reduce((best, c) => (Math.abs(c - target) < Math.abs(best - target) ? c : best));
};

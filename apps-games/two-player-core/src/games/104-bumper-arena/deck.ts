import {
  CENTER_X,
  CENTER_Y,
  DECK_CORNER,
  DECK_LENGTH,
  DECK_MIN_LENGTH,
  DECK_MIN_WIDTH,
  DECK_WIDTH,
  SQUEEZE_RATE,
  SQUEEZE_START_TICKS,
} from "./constants";
import type { Deck } from "./types";

/** The deck `tick` steps into a round: full size, then 1 unit a second off each side down to the minimum. */
export const deckAt = (tick: number): Deck => {
  const shrink = Math.max(0, (tick - SQUEEZE_START_TICKS) / 60) * SQUEEZE_RATE;
  const hx = Math.max(DECK_MIN_WIDTH, DECK_WIDTH - 2 * shrink) / 2;
  const hy = Math.max(DECK_MIN_LENGTH, DECK_LENGTH - 2 * shrink) / 2;
  return { x: CENTER_X, y: CENTER_Y, hx, hy, corner: DECK_CORNER };
};

/** Signed distance from a point to the deck edge: positive inside, negative outside. */
export const edgeDistance = (deck: Deck, x: number, y: number): number => {
  const qx = Math.abs(x - deck.x) - (deck.hx - deck.corner);
  const qy = Math.abs(y - deck.y) - (deck.hy - deck.corner);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return deck.corner - (outside + inside);
};

export const onDeck = (deck: Deck, x: number, y: number): boolean => edgeDistance(deck, x, y) >= 0;

/** Unit vector pointing from the deck centre toward the nearest edge, seen from (x, y). */
export const outward = (deck: Deck, x: number, y: number): { x: number; y: number } => {
  const dx = x - deck.x;
  const dy = y - deck.y;
  const qx = Math.abs(dx) - (deck.hx - deck.corner);
  const qy = Math.abs(dy) - (deck.hy - deck.corner);
  let nx: number;
  let ny: number;
  if (qx > 0 && qy > 0) {
    nx = Math.sign(dx) * qx;
    ny = Math.sign(dy) * qy;
  } else if (qx > qy) {
    nx = Math.sign(dx) || 1;
    ny = 0;
  } else {
    nx = 0;
    ny = Math.sign(dy) || 1;
  }
  const length = Math.hypot(nx, ny);
  return { x: nx / length, y: ny / length };
};

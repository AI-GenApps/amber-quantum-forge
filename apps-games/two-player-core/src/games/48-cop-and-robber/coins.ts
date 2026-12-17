import type { Rng } from "@web-games/kit";
import {
  COIN_GAP,
  COIN_MARGIN,
  COIN_SPACING,
  MAX_COINS,
  PLANT_R,
  PLANTS,
  ROOM_H,
  ROOM_W,
  SEQUENCE_LENGTH,
} from "./constants";
import { distance } from "./motion";
import type { Vec } from "./types";

const clearOfPlants = (p: Vec): boolean =>
  PLANTS.every((plant) => distance(p, plant) >= PLANT_R + COIN_GAP);

/** The seeded coin spots: every one clear of the plants, read in order by both legs. */
export const buildSequence = (rng: Rng): Vec[] => {
  const spots: Vec[] = [];
  for (let attempt = 0; spots.length < SEQUENCE_LENGTH && attempt < 5000; attempt += 1) {
    const spot = {
      x: Math.round(rng.float(COIN_MARGIN, ROOM_W - COIN_MARGIN) * 10) / 10,
      y: Math.round(rng.float(COIN_MARGIN, ROOM_H - COIN_MARGIN) * 10) / 10,
    };
    if (clearOfPlants(spot)) spots.push(spot);
  }
  return spots;
};

export interface CoinPlacement {
  readonly coin: Vec;
  readonly cursor: number;
}

/**
 * The next coin from the sequence that is at least 14 units from both actors and 10 from the coins
 * already down, scanning at most one full lap; null when no spot qualifies right now.
 */
export const nextCoin = (
  sequence: readonly Vec[],
  cursor: number,
  coins: readonly Vec[],
  actors: readonly Vec[],
): CoinPlacement | null => {
  for (let i = 0; i < sequence.length; i += 1) {
    const at = (cursor + i) % sequence.length;
    const spot = sequence[at] as Vec;
    if (
      actors.every((a) => distance(a, spot) >= COIN_GAP) &&
      coins.every((c) => distance(c, spot) >= COIN_SPACING)
    ) {
      return { coin: spot, cursor: (at + 1) % sequence.length };
    }
  }
  return null;
};

/** Tops the floor up to `MAX_COINS` coins minus `pending` replacements that are still to come. */
export const fillCoins = (
  sequence: readonly Vec[],
  cursor: number,
  coins: readonly Vec[],
  actors: readonly Vec[],
  pending: number,
): { coins: Vec[]; cursor: number } => {
  const next = [...coins];
  let at = cursor;
  while (next.length + pending < MAX_COINS) {
    const placed = nextCoin(sequence, at, next, actors);
    if (placed === null) break;
    next.push(placed.coin);
    at = placed.cursor;
  }
  return { coins: next, cursor: at };
};

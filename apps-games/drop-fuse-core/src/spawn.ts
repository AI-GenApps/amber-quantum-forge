import { type RngState, rngInt } from "@web-games/arcade-contract";
import { SPAWN_WEIGHTS } from "./constants";

/** Highest tier a spawned tile may have; it grows with the highest tier reached. */
export const spawnCap = (highest: number): number => {
  if (highest >= 9) return 5;
  if (highest >= 6) return 4;
  return 3;
};

/** Draws one tile for the queue from the seeded generator. */
export const drawTile = (rng: RngState, highest: number): { value: number; state: RngState } => {
  const weights = SPAWN_WEIGHTS.slice(0, spawnCap(highest));
  const total = weights.reduce((sum, w) => sum + w, 0);
  const draw = rngInt(rng, total);
  let rest = draw.value;
  let tier = 1;
  while (rest >= (weights[tier - 1] as number)) {
    rest -= weights[tier - 1] as number;
    tier += 1;
  }
  return { value: tier, state: draw.state };
};

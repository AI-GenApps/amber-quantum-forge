import type { Rng } from "@web-games/kit";
import {
  FISH_APART,
  FISH_HOLE_GAP,
  FISH_WALL_GAP,
  HOLE,
  RINK_HEIGHT,
  RINK_WIDTH,
  SPAWN_ATTEMPTS,
  SPAWN_FALLBACK,
} from "./constants";
import { distance } from "./physics";
import type { Vec } from "./types";

const fits = (point: Vec, others: readonly Vec[]): boolean =>
  distance(point, HOLE) >= HOLE.r + FISH_HOLE_GAP &&
  others.every((other) => distance(point, other) >= FISH_APART);

/**
 * A seeded point on the ice: at least 14 units from the hole's rim, 10 from a wall and 20 from
 * every other fish. Draws only from `rng`, so a match is the same for the same seed.
 */
export const spawnFish = (rng: Rng, others: readonly Vec[]): Vec => {
  for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt += 1) {
    const point = {
      x: rng.float(FISH_WALL_GAP, RINK_WIDTH - FISH_WALL_GAP),
      y: rng.float(FISH_WALL_GAP, RINK_HEIGHT - FISH_WALL_GAP),
    };
    if (fits(point, others)) return point;
  }
  return SPAWN_FALLBACK;
};

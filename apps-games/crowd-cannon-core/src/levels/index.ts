import { fnv1a } from "@web-games/arcade-contract";
import { GAME_ID, LEVEL_COUNT } from "../constants";
import type { Level } from "../types";
import { WORLD1 } from "./world1";
import { WORLD2 } from "./world2";
import { WORLD3 } from "./world3";
import { WORLD4 } from "./world4";

/** The 60 campaign levels in order (index = id - 1). */
export const LEVELS: readonly Level[] = [...WORLD1, ...WORLD2, ...WORLD3, ...WORLD4];

/** Level `id` (1..60). Throws `RangeError` for any other number. */
export const levelOf = (id: number): Level => {
  const level = LEVELS[id - 1];
  if (!Number.isInteger(id) || level === undefined || id > LEVEL_COUNT) {
    throw new RangeError(`no such level: ${id}`);
  }
  return level;
};

/** The fixed seed of a campaign level (the spread of the glims is the only thing it draws). */
export const levelSeed = (id: number): number => fnv1a(`${GAME_ID}:level:${id}`);

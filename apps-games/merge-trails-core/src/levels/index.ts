import { fnv1a } from "@web-games/arcade-contract";
import { LEVELS_A } from "./data-a";
import { LEVELS_B } from "./data-b";
import { TUNING } from "./tuning";
import type { LevelBase, LevelDef } from "./types";

export const LEVEL_COUNT = 40;
export const LEVELS_PER_CHAPTER = 8;
export const CHAPTER_NAMES = [
  "Trailhead",
  "Frostline",
  "Keyhole Pass",
  "Stone Meadows",
  "Summit Ridge",
] as const;

/** The hand-written part of the 40 levels (no solver numbers yet). */
export const LEVEL_BASES: readonly LevelBase[] = [...LEVELS_A, ...LEVELS_B];

/** The fixed seed of a level: spawns are the same on every attempt, so a level is a real puzzle. */
export const levelSeed = (id: number): number => fnv1a(`merge-trails:level:${id}`);

export const isLevelId = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= LEVEL_COUNT;

/** The full definition of level `id` (1..40). Throws `RangeError` for any other number. */
export const levelDef = (id: number): LevelDef => {
  if (!isLevelId(id)) throw new RangeError(`level must be 1..${LEVEL_COUNT}, got ${String(id)}`);
  const base = LEVEL_BASES[id - 1] as LevelBase;
  const tuning = TUNING[id];
  if (!tuning) throw new RangeError(`level ${id} has no solver tuning`);
  return {
    ...base,
    ...tuning,
    chapter: Math.ceil(id / LEVELS_PER_CHAPTER),
    seed: levelSeed(id),
  };
};

export const allLevels = (): readonly LevelDef[] =>
  Array.from({ length: LEVEL_COUNT }, (_, i) => levelDef(i + 1));

export type { LevelBase, LevelDef, LevelTuning } from "./types";

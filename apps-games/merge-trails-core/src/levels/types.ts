import type { BoardSize, Goal } from "../types";

/** What a level author writes. The numbers that depend on the solver live in `tuning.ts`. */
export interface LevelBase {
  /** 1..40, the order of the campaign. */
  readonly id: number;
  readonly name: string;
  readonly size: BoardSize;
  /** `size` rows of `size` characters, see `parse.ts`. */
  readonly rows: readonly string[];
  readonly goal: Goal;
  /** A tile spawns after every n-th move (0 never). */
  readonly spawnEvery: number;
  /** The tier of a spawn is picked uniformly from this list. */
  readonly spawnTiers: readonly number[];
}

/** What the solver found for a level: the limit, the star thresholds and a winning move list. */
export interface LevelTuning {
  /** The level is lost when this many moves were played without reaching the goal. */
  readonly moveLimit: number;
  /** Win within `[three, two]` moves for 3 or 2 stars. */
  readonly stars: readonly [number, number];
  /** A reference win (encoded moves) that earns 3 stars; proof the level is solvable. */
  readonly solution: string;
}

export interface LevelDef extends LevelBase, LevelTuning {
  /** 1..5: five chapters of eight levels. */
  readonly chapter: number;
  /** The fixed seed of the level (spawns are the same on every attempt). */
  readonly seed: number;
}

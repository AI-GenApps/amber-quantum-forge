import { createRng } from "./prng";

export type BotDifficulty = "easy" | "medium" | "hard";

/** Ludo per-move probability of choosing a sub-optimal legal move. */
export const BLUNDER_RATE: Readonly<Record<BotDifficulty, number>> = {
  easy: 0.35,
  medium: 0.18,
  hard: 0.06,
};

/**
 * Whether the bot plays a sub-optimal legal move this turn. `difficulty` is a
 * named level or an explicit probability in [0, 1]. Deterministic per seed
 * (include the move number in it).
 */
export function shouldBlunder(seed: string, difficulty: BotDifficulty | number): boolean {
  const rate = typeof difficulty === "number" ? difficulty : BLUNDER_RATE[difficulty];
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw new RangeError(`shouldBlunder: rate must be within [0, 1], got ${rate}`);
  }
  return createRng(`blunder:${seed}`)() < rate;
}

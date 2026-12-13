import { applyMove, newGame, type State } from "@web-games/drop-fuse-core";

/** A seed whose first `n` drops (all in column 0 and 1 alternating) are legal and safe. */
export const stateAfter = (seed: number, moves: readonly number[]): State => {
  let state = newGame(seed);
  for (const move of moves) state = applyMove(state, move).state;
  return state;
};

/** Deterministic pseudo-random columns. */
export const columns = (seed: number, count: number): number[] => {
  let x = seed >>> 0 || 1;
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    out.push(x % 5);
  }
  return out;
};

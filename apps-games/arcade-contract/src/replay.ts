import type { GameOptions, ReplayableCore, ReplayResult } from "./core";
import type { Seed } from "./seed";

/** No game accepts more moves than one encoded move string can hold. */
export const MAX_MOVES_PER_GAME = 20_000;

const failure = (
  reason: NonNullable<ReplayResult["reason"]>,
  movesCount: number,
): ReplayResult => ({
  valid: false,
  finished: false,
  score: 0,
  best: 0,
  movesCount,
  reason,
});

/**
 * The standard `replay` built from `newGame` and `applyMove`. Cores export
 * `replay = (seed, moves, options) => replayWith(core, seed, moves, options)`.
 */
export const replayWith = <State, Move, Options extends GameOptions>(
  core: ReplayableCore<State, Move, Options>,
  seed: Seed,
  moves: readonly Move[],
  options?: Options,
): ReplayResult => {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return failure("bad_seed", 0);
  if (moves.length > MAX_MOVES_PER_GAME) return failure("too_long", 0);
  let state = core.newGame(seed, options);
  let applied = 0;
  for (const move of moves) {
    if (core.isOver(state)) return failure("move_after_end", applied);
    try {
      state = core.applyMove(state, move).state;
    } catch {
      // IllegalMoveError, or a malformed move that a core did not anticipate: never a server crash.
      return failure("illegal_move", applied);
    }
    applied += 1;
  }
  return {
    valid: true,
    finished: core.isOver(state),
    score: core.scoreOf(state),
    best: core.bestOf(state),
    movesCount: applied,
  };
};

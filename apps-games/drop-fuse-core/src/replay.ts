import { replayWith } from "@web-games/arcade-contract";
import { applyMove, bestOf, isOver, newGame, scoreOf } from "./rules";
import type { Move, Options, State } from "./types";

const replayable = { newGame, applyMove, isOver, scoreOf, bestOf };

/** Replays a whole game from its seed; never throws (see `replayWith`). */
export const replay = (seed: number, moves: readonly Move[], options?: Options) =>
  replayWith<State, Move, Options>(replayable, seed, moves, options);

import {
  dailySeedFor,
  type GameCore,
  type ReplayResult,
  replayWith,
} from "@web-games/arcade-contract";
import { decodeMoves, encodeMoves } from "./codec";
import { applyMove, bestOf, DAILY_OPTIONS, isOver, legalMoves, newGame, scoreOf } from "./game";
import { emptySave, SAVE_VERSION, type Save, validateSave } from "./save";
import type { Move, Options, State, TrailEvent } from "./types";

export const GAME_ID = "merge-trails";

export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

const REFUSED: ReplayResult = {
  valid: false,
  finished: false,
  score: 0,
  best: 0,
  movesCount: 0,
  reason: "bad_seed",
};

/** Replays a whole game; options that `newGame` refuses (a level 99) are refused, never thrown. */
export const replay = (seed: number, moves: readonly Move[], options?: Options): ReplayResult => {
  try {
    if (Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) newGame(seed, options);
  } catch {
    return REFUSED;
  }
  return replayWith({ newGame, applyMove, isOver, scoreOf, bestOf }, seed, moves, options);
};

export const core: GameCore<State, Move, Save, Options, TrailEvent> = {
  gameId: GAME_ID,
  saveVersion: SAVE_VERSION,
  dailyOptions: DAILY_OPTIONS,
  newGame,
  applyMove,
  legalMoves,
  isOver,
  scoreOf,
  bestOf,
  replay,
  encodeMoves,
  decodeMoves,
  emptySave,
  validateSave,
  dailySeed,
};

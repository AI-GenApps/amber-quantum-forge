import {
  type DecodeResult,
  dailySeedFor,
  decodeInts,
  encodeInts,
  type GameCore,
  replayWith,
  type SaveResult,
} from "@web-games/arcade-contract";
import { applyMove, bestOf, isOver, legalMoves, newGame, scoreOf } from "./game";
import { emptySave, parseSave, SAVE_VERSION } from "./save";
import {
  MOVES,
  type Move,
  type Options,
  type Save,
  type SavedRun,
  type State,
  type TideEvent,
} from "./types";

export const GAME_ID = "tide-tiles";
export const dailyOptions: Options = {};

export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);

export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null || ints.some((m) => !(MOVES as readonly number[]).includes(m))) {
    return { ok: false, error: "not an encoded list of swipes" };
  }
  return { ok: true, moves: ints as Move[] };
};

export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

/** Rebuilds the state of an unfinished saved run by replaying it; null when it does not replay or is over. */
export const resumeRun = (run: SavedRun): State | null => {
  const decoded = decodeMoves(run.moves);
  if (!decoded.ok) return null;
  let state = newGame(run.seed);
  for (const move of decoded.moves) {
    if (isOver(state)) return null;
    try {
      state = applyMove(state, move).state;
    } catch {
      return null;
    }
  }
  return isOver(state) ? null : state;
};

/** `parseSave` plus: a saved run that no longer replays (or is already over) is dropped, not an error. */
export const validateSave = (input: unknown): SaveResult<Save> => {
  const parsed = parseSave(input);
  if (!parsed.ok || parsed.value.run === null || resumeRun(parsed.value.run) !== null)
    return parsed;
  return { ok: true, value: { ...parsed.value, run: null } };
};

export const core: GameCore<State, Move, Save, Options, TideEvent> = {
  gameId: GAME_ID,
  saveVersion: SAVE_VERSION,
  dailyOptions,
  newGame,
  applyMove,
  legalMoves,
  isOver,
  scoreOf,
  bestOf,
  replay: (seed, moves, options) => replayWith(core, seed, moves, options),
  encodeMoves,
  decodeMoves,
  emptySave,
  validateSave,
  dailySeed,
};

export const replay: typeof core.replay = (seed, moves, options) =>
  core.replay(seed, moves, options);

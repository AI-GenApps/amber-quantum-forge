import {
  type DecodeResult,
  dailySeedFor,
  decodeInts,
  encodeInts,
  type GameCore,
  IllegalMoveError,
  replayWith,
  rngFrom,
  rngInt,
  type SaveResult,
  type StepResult,
  type VersionedSave,
} from "@web-games/arcade-contract";

/**
 * STUB (milestone B1): satisfies the arcade contract so the server, the app and the tests can be
 * wired, but plays no real Element Forge rules. Milestone G1 replaces this file with the real core.
 */
const GAME_ID = "element-forge";
export const SAVE_VERSION = 1;
const STUB_MOVES = 12;
const MOVE_KINDS = 4;

export type Move = number;
export interface State {
  readonly rng: number;
  readonly moves: number;
  readonly score: number;
}
export interface Save extends VersionedSave {
  readonly best: number;
}
type Options = Readonly<Record<string, never>>;

export const dailyOptions: Options = {};

export const newGame = (seed: number): State => ({ rng: rngFrom(seed), moves: 0, score: 0 });
export const isOver = (state: State): boolean => state.moves >= STUB_MOVES;
export const legalMoves = (state: State): readonly Move[] =>
  isOver(state) ? [] : Array.from({ length: MOVE_KINDS }, (_, i) => i);
export const scoreOf = (state: State): number => state.score;
export const bestOf = (state: State): number => state.score;

export const applyMove = (state: State, move: Move): StepResult<State> => {
  if (isOver(state) || !Number.isInteger(move) || move < 0 || move >= MOVE_KINDS) {
    throw new IllegalMoveError();
  }
  const draw = rngInt(state.rng, 4);
  const next = { rng: draw.state, moves: state.moves + 1, score: state.score + draw.value + 1 };
  return { state: next, events: [{ type: "stub" }] };
};

export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);
export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null || ints.some((m) => m >= MOVE_KINDS)) {
    return { ok: false, error: "not an encoded move list" };
  }
  return { ok: true, moves: ints };
};

export const emptySave = (): Save => ({ version: SAVE_VERSION, best: 0 });
export const validateSave = (input: unknown): SaveResult<Save> => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "save must be an object" };
  }
  const { version, best } = input as Record<string, unknown>;
  if (version !== SAVE_VERSION) return { ok: false, error: "unsupported save version" };
  if (typeof best !== "number" || !Number.isFinite(best) || best < 0) {
    return { ok: false, error: "best must be a number >= 0" };
  }
  return { ok: true, value: { version: SAVE_VERSION, best } };
};

export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

export const core: GameCore<State, Move, Save, Options> = {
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

import type { Seed } from "./seed";

/** Game options (board size, mode...). Plain JSON values only, so they can be stored and replayed. */
export type GameOptions = Readonly<Record<string, string | number | boolean>>;

/** Anything a move can announce to the UI (merge, spawn, game over...). Plain JSON. */
export interface GameEvent {
  readonly type: string;
}

export interface StepResult<State, Event extends GameEvent = GameEvent> {
  readonly state: State;
  readonly events: readonly Event[];
}

/** Why a replay was refused. `reason` of {@link ReplayResult} is one of these. */
export type ReplayFailure =
  | "bad_seed"
  | "too_long"
  | "illegal_move"
  | "move_after_end"
  | "bad_encoding";

export interface ReplayResult {
  /** True when every move was legal and in order. `score` and `best` are only meaningful then. */
  readonly valid: boolean;
  /** True when the game was over after the last move. */
  readonly finished: boolean;
  /** Final score of the replayed game. */
  readonly score: number;
  /** The game's second headline number (highest tier reached, longest chain...); 0 if unused. */
  readonly best: number;
  /** Number of moves applied. */
  readonly movesCount: number;
  readonly reason?: ReplayFailure;
}

export type DecodeResult<Move> =
  | { readonly ok: true; readonly moves: readonly Move[] }
  | { readonly ok: false; readonly error: string };

export type SaveResult<Save> =
  | { readonly ok: true; readonly value: Save }
  | { readonly ok: false; readonly error: string };

/** Every save has a numeric `version` (the core's {@link GameCore.saveVersion} once migrated). */
export interface VersionedSave {
  readonly version: number;
}

/** Thrown by `applyMove` for a move that is not in `legalMoves(state)`. */
export class IllegalMoveError extends Error {
  constructor(message = "illegal move") {
    super(message);
    this.name = "IllegalMoveError";
  }
}

/**
 * The contract every game core (`@web-games/<slug>-core`) implements and exports, as a `core`
 * object next to the individual functions. It is what the server replays to validate a daily
 * result and what the app drives, so it must be pure and deterministic:
 *
 * - No `Date`, `Math.random`, DOM, network or storage. Randomness comes from the seed
 *   (see `rngFrom`/`rngNext`), kept inside the state.
 * - `State`, `Move`, `Event` and `Save` are plain JSON: `JSON.parse(JSON.stringify(x))` is a copy.
 * - `applyMove` never mutates its input and throws {@link IllegalMoveError} for illegal moves.
 *   A move that would change nothing (a swipe where nothing slides) is illegal.
 * - `legalMoves(state)` is empty exactly when `isOver(state)`.
 */
export interface GameCore<
  State,
  Move,
  Save extends VersionedSave = VersionedSave,
  Options extends GameOptions = GameOptions,
  Event extends GameEvent = GameEvent,
> {
  /** Stable slug, e.g. "tide-tiles". Also the API path segment and the daily seed namespace. */
  readonly gameId: string;
  /** Bump when the `Save` shape changes; `validateSave` migrates older versions. */
  readonly saveVersion: number;
  /** Options of the daily board (same for everyone); `{}` when the game has none. */
  readonly dailyOptions: Options;

  newGame(seed: Seed, options?: Options): State;
  applyMove(state: State, move: Move): StepResult<State, Event>;
  legalMoves(state: State): readonly Move[];
  isOver(state: State): boolean;
  /** Current score of a state. */
  scoreOf(state: State): number;
  /** Current "best" number of a state (see {@link ReplayResult.best}). */
  bestOf(state: State): number;

  /** Replays a whole game from its seed. Never throws; `valid: false` carries a `reason`. */
  replay(seed: Seed, moves: readonly Move[], options?: Options): ReplayResult;
  /** Compact string of a move list (see `encodeInts`); at most `MAX_ENCODED_LENGTH` characters. */
  encodeMoves(moves: readonly Move[]): string;
  /** Inverse of `encodeMoves`. Never throws: garbage yields `{ ok: false }`. */
  decodeMoves(encoded: string): DecodeResult<Move>;

  /** A fresh save for a new player; always passes `validateSave`. */
  emptySave(): Save;
  /** Checks (and migrates) untrusted data from storage or the cloud. Never throws. */
  validateSave(input: unknown): SaveResult<Save>;
  /** The seed of the daily board of a UTC date (`YYYY-MM-DD`); throws `RangeError` otherwise. */
  dailySeed(utcDate: string): Seed;
}

/** Everything `replayWith` needs from a core. */
export type ReplayableCore<State, Move, Options extends GameOptions> = Pick<
  GameCore<State, Move, VersionedSave, Options>,
  "newGame" | "applyMove" | "isOver" | "scoreOf" | "bestOf"
>;

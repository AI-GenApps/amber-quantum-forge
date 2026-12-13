import {
  type GameEvent,
  IllegalMoveError,
  type ReplayResult,
  replayWith,
  rngFrom,
  rngInt,
  type Seed,
  type StepResult,
} from "@web-games/arcade-contract";
import { CELL_COUNT, DIRECTIONS, type Direction, isDirection } from "./board";
import { type BoardSlide, slideBoard, type TileMerge, type TileMove } from "./slide";
import { MAX_TIER, SPAWN_TIER_TWO_ONE_IN, START_TILES, WIN_TIER } from "./tiers";

export type Move = Direction;
export type HexHiveOptions = Readonly<Record<string, never>>;
/** The daily board has no options: same rules for everyone. */
export const dailyOptions: HexHiveOptions = {};

/** Plain JSON. `cells[i]` is the tier of the tile on cell i (0 = empty), see `CELLS`. */
export interface State {
  readonly cells: readonly number[];
  /** State of the seeded generator that draws every spawn. */
  readonly rng: number;
  readonly score: number;
  /** Moves made so far. */
  readonly moves: number;
  /** Highest tier on the board so far. */
  readonly best: number;
  /** True once a tile of {@link WIN_TIER} has been made. */
  readonly won: boolean;
}

export type HexEvent =
  | ({ readonly type: "move" } & TileMove)
  | ({ readonly type: "merge" } & TileMerge)
  | { readonly type: "spawn"; readonly cell: number; readonly tier: number }
  /** A new highest tier (3 and up). */
  | { readonly type: "milestone"; readonly tier: number }
  | { readonly type: "win" }
  | { readonly type: "gameOver" };

const spawn = (
  cells: number[],
  rng: number,
): { rng: number; cell: number; tier: number } | null => {
  const empty: number[] = [];
  cells.forEach((tier, cell) => {
    if (tier === 0) empty.push(cell);
  });
  if (empty.length === 0) return null;
  const where = rngInt(rng, empty.length);
  const kind = rngInt(where.state, SPAWN_TIER_TWO_ONE_IN);
  const cell = empty[where.value] as number;
  const tier = kind.value === 0 ? 2 : 1;
  cells[cell] = tier;
  return { rng: kind.state, cell, tier };
};

/** A fresh board of three tiles drawn from the seed. `options` is accepted for contract symmetry. */
export const newGame = (seed: Seed, _options?: HexHiveOptions): State => {
  const cells = new Array<number>(CELL_COUNT).fill(0);
  let rng = rngFrom(seed);
  let best = 0;
  for (let i = 0; i < START_TILES; i += 1) {
    const made = spawn(cells, rng) as { rng: number; tier: number };
    rng = made.rng;
    best = Math.max(best, made.tier);
  }
  return { cells, rng, score: 0, moves: 0, best, won: false };
};

/** A state of a given board, for tests and tools; throws `RangeError` for a board that is not 19 tiers. */
export const makeState = (cells: readonly number[], seed: Seed = 0): State => {
  if (
    cells.length !== CELL_COUNT ||
    !cells.every((t) => Number.isInteger(t) && t >= 0 && t <= MAX_TIER)
  ) {
    throw new RangeError(`a board is ${CELL_COUNT} tiers between 0 and ${MAX_TIER}`);
  }
  const best = Math.max(0, ...cells);
  return { cells: [...cells], rng: rngFrom(seed), score: 0, moves: 0, best, won: best >= WIN_TIER };
};

const slideOf = (state: State, move: Direction): BoardSlide => slideBoard(state.cells, move);

/** The directions in which something slides or merges, ascending. Empty exactly when the game is over. */
export const legalMoves = (state: State): readonly Move[] =>
  DIRECTIONS.filter((direction) => slideOf(state, direction).changed);

export const isOver = (state: State): boolean =>
  !DIRECTIONS.some((direction) => slideOf(state, direction).changed);

export const scoreOf = (state: State): number => state.score;
/** The highest tier reached. */
export const bestOf = (state: State): number => state.best;

/**
 * Slides every tile along `move`, merges equal neighbours once, then spawns one tile on a random
 * empty cell. A swipe where nothing moves or merges throws {@link IllegalMoveError}.
 */
export const applyMove = (state: State, move: Move): StepResult<State, HexEvent> => {
  if (!isDirection(move)) throw new IllegalMoveError(`not a direction: ${String(move)}`);
  const slid = slideOf(state, move);
  if (!slid.changed) throw new IllegalMoveError("nothing slides that way");
  const cells = slid.cells;
  const events: HexEvent[] = [
    ...slid.moves.map((m): HexEvent => ({ type: "move", ...m })),
    ...slid.merges.map((m): HexEvent => ({ type: "merge", ...m })),
  ];
  // A slide leaves a hole: a tile moved into an empty cell, or two tiles became one.
  const made = spawn(cells, state.rng) as { rng: number; cell: number; tier: number };
  events.push({ type: "spawn", cell: made.cell, tier: made.tier });
  const highest = Math.max(state.best, made.tier, ...slid.merges.map((m) => m.tier));
  if (highest > state.best && highest >= 3) events.push({ type: "milestone", tier: highest });
  const won = state.won || highest >= WIN_TIER;
  if (won && !state.won) events.push({ type: "win" });
  const next: State = {
    cells,
    rng: made.rng,
    score: state.score + slid.gain,
    moves: state.moves + 1,
    best: highest,
    won,
  };
  if (isOver(next)) events.push({ type: "gameOver" });
  return { state: next, events };
};

export type { GameEvent };

export const replay = (
  seed: Seed,
  moves: readonly Move[],
  options?: HexHiveOptions,
): ReplayResult =>
  replayWith({ newGame, applyMove, isOver, scoreOf, bestOf }, seed, moves, options);

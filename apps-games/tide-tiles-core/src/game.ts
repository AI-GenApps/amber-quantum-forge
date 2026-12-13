import {
  IllegalMoveError,
  MAX_MOVES_PER_GAME,
  rngFrom,
  rngInt,
  type StepResult,
} from "@web-games/arcade-contract";
import { openCells, slide, tilesInRow } from "./board";
import {
  CELLS,
  MAX_TIDE,
  MOVES,
  type Move,
  RECEDE_TIER,
  SIZE,
  SPAWN_HIGH_ONE_IN,
  type State,
  TIDE_PERIOD,
  type TideEvent,
  WIN_TIER,
} from "./types";

interface Spawned {
  readonly board: readonly number[];
  readonly rng: number;
  readonly event: TideEvent | null;
}

/** Drops one tier-1 (or, one time in ten, tier-2) tile on a random open cell; none if there is no room. */
const spawn = (board: readonly number[], rng: number, tide: number): Spawned => {
  const open = openCells(board, tide);
  if (open.length === 0) return { board, rng, event: null };
  const cellDraw = rngInt(rng, open.length);
  const tierDraw = rngInt(cellDraw.state, SPAWN_HIGH_ONE_IN);
  const at = open[cellDraw.value] as number;
  const tier = tierDraw.value === 0 ? 2 : 1;
  const next = board.slice();
  next[at] = tier;
  return { board: next, rng: tierDraw.state, event: { type: "spawn", at, tier } };
};

const topTier = (board: readonly number[]): number => board.reduce((a, b) => Math.max(a, b), 0);

export const newGame = (seed: number): State => {
  const empty = Array.from({ length: CELLS }, () => 0);
  const first = spawn(empty, rngFrom(seed), 0);
  const second = spawn(first.board, first.rng, 0);
  return {
    rng: second.rng,
    board: second.board,
    swipes: 0,
    tide: 0,
    score: 0,
    top: topTier(second.board),
  };
};

/** Directions whose swipe changes the board: the legal moves. Empty once the game is over. */
export const legalMoves = (state: State): readonly Move[] =>
  state.swipes >= MAX_MOVES_PER_GAME
    ? []
    : MOVES.filter((move) => slide(state.board, move, state.tide).changed);

export const isOver = (state: State): boolean => legalMoves(state).length === 0;

/** True once a tile of `WIN_TIER` has been built (the run continues). */
export const isWon = (state: State): boolean => state.top >= WIN_TIER;

/** Swipes until the next tide rise, or 0 while the tide is at its maximum. */
export const swipesUntilRise = (state: State): number =>
  state.tide >= MAX_TIDE ? 0 : TIDE_PERIOD - (state.swipes % TIDE_PERIOD);

/**
 * One swipe. Order of a move: slide and merge above the water, score, recede one row if a merge
 * made a tile of RECEDE_TIER or more, rise one row if this is a multiple of TIDE_PERIOD swipes,
 * then spawn on an open cell above the (new) water line.
 */
export const applyMove = (state: State, move: Move): StepResult<State, TideEvent> => {
  if (!MOVES.includes(move) || state.swipes >= MAX_MOVES_PER_GAME) throw new IllegalMoveError();
  const slid = slide(state.board, move, state.tide);
  if (!slid.changed) throw new IllegalMoveError("nothing slides that way");
  const events: TideEvent[] = [...slid.events];
  const swipes = state.swipes + 1;
  let tide = state.tide;

  if (slid.mergedTier >= RECEDE_TIER && tide > 0) {
    // The highest submerged row thaws first; the bottom row is the last to go.
    const thawed = tilesInRow(slid.board, SIZE - tide);
    tide -= 1;
    events.push({ type: "tide-recede", tide, thawed });
  }
  if (swipes % TIDE_PERIOD === 0 && tide < MAX_TIDE) {
    tide += 1;
    events.push({ type: "tide-rise", tide, frozen: tilesInRow(slid.board, SIZE - tide) });
  }

  const dropped = spawn(slid.board, state.rng, tide);
  if (dropped.event) events.push(dropped.event);
  const next: State = {
    rng: dropped.rng,
    board: dropped.board,
    swipes,
    tide,
    score: state.score + slid.points,
    top: Math.max(state.top, topTier(dropped.board)),
  };
  if (isOver(next)) events.push({ type: "game-over" });
  return { state: next, events };
};

export const scoreOf = (state: State): number => state.score;
export const bestOf = (state: State): number => state.top;

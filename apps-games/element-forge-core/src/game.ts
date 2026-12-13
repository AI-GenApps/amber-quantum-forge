import { IllegalMoveError, rngFrom, rngInt, type StepResult } from "@web-games/arcade-contract";
import { emptyCells, slide, slidingDirections, type Travel } from "./board";
import {
  CATALYST,
  CATALYST_EVERY,
  CELL_COUNT,
  DIRECTION_COUNT,
  EMPTY,
  SAND_ONE_IN,
  TOP_TIER,
} from "./elements";

export type Move = number;

/** Plain JSON. `board` is row-major, see `elements.ts` for the cell values. */
export interface State {
  readonly board: readonly number[];
  readonly rng: number;
  /** Moves played so far; a catalyst spawns after every `CATALYST_EVERY`-th. */
  readonly moves: number;
  readonly score: number;
  /** Highest tier on the board so far (the game's "best"). */
  readonly top: number;
  /** Bitmask of the tiers forged or spawned this game. */
  readonly discovered: number;
  /** Catalysts that merged this game. */
  readonly catalysts: number;
}

export type ForgeEvent =
  | { readonly type: "slide"; readonly direction: number; readonly travel: readonly Travel[] }
  | {
      readonly type: "merge";
      readonly at: number;
      readonly tier: number;
      readonly catalyst: boolean;
      readonly points: number;
    }
  | { readonly type: "discover"; readonly tier: number }
  | { readonly type: "spawn"; readonly at: number; readonly tier: number }
  | { readonly type: "catalyst"; readonly at: number }
  | { readonly type: "win" }
  | { readonly type: "over" };

const bit = (tier: number): number => 1 << tier;

interface Spawned {
  readonly board: number[];
  readonly rng: number;
  readonly at: number;
  readonly cell: number;
}

/** Puts one seeded tile on a seeded empty cell. Needs at least one empty cell. */
const spawn = (board: readonly number[], rng: number, catalyst: boolean): Spawned => {
  const free = emptyCells(board);
  const pick = rngInt(rng, free.length);
  let state = pick.state;
  let cell = CATALYST;
  if (!catalyst) {
    const roll = rngInt(state, SAND_ONE_IN);
    state = roll.state;
    cell = roll.value === 0 ? 2 : 1;
  }
  const at = free[pick.value] as number;
  const next = board.slice();
  next[at] = cell;
  return { board: next, rng: state, at, cell };
};

const topOf = (board: readonly number[], previous: number): number =>
  board.reduce(
    (top, cell) => (cell >= 1 && cell <= TOP_TIER + 1 ? Math.max(top, cell - 1) : top),
    previous,
  );

/** A fresh board: two seeded material tiles. `options` is unused (the game has none). */
export const newGame = (seed: number): State => {
  const first = spawn(new Array<number>(CELL_COUNT).fill(EMPTY), rngFrom(seed), false);
  const second = spawn(first.board, first.rng, false);
  return {
    board: second.board,
    rng: second.rng,
    moves: 0,
    score: 0,
    top: topOf(second.board, 0),
    discovered: bit(first.cell - 1) | bit(second.cell - 1),
    catalysts: 0,
  };
};

export const legalMoves = (state: State): readonly Move[] => slidingDirections(state.board);
export const isOver = (state: State): boolean => legalMoves(state).length === 0;
export const scoreOf = (state: State): number => state.score;
export const bestOf = (state: State): number => state.top;
/** True once the last material has been forged; play continues after it. */
export const hasWon = (state: State): boolean => state.top >= TOP_TIER;
/** Moves left until the next catalyst appears (1..CATALYST_EVERY). */
export const movesUntilCatalyst = (state: State): number =>
  CATALYST_EVERY - (state.moves % CATALYST_EVERY);

export const applyMove = (state: State, move: Move): StepResult<State, ForgeEvent> => {
  if (!Number.isInteger(move) || move < 0 || move >= DIRECTION_COUNT) throw new IllegalMoveError();
  const slid = slide(state.board, move);
  if (!slid.changed) throw new IllegalMoveError("nothing slides that way");

  const events: ForgeEvent[] = [{ type: "slide", direction: move, travel: slid.travel }];
  let discovered = state.discovered;
  let catalysts = state.catalysts;
  for (const merge of slid.merges) {
    events.push({
      type: "merge",
      at: merge.at,
      tier: merge.tier,
      catalyst: merge.catalyst,
      points: merge.points,
    });
    if (merge.catalyst) catalysts += 1;
    if ((discovered & bit(merge.tier)) === 0) {
      discovered |= bit(merge.tier);
      events.push({ type: "discover", tier: merge.tier });
    }
  }

  const moves = state.moves + 1;
  const isCatalystTurn = moves % CATALYST_EVERY === 0;
  // A move that changes the board never fills it, so a cell is always free for the spawn.
  const spawned = spawn(slid.board, state.rng, isCatalystTurn);
  if (isCatalystTurn) {
    events.push({ type: "catalyst", at: spawned.at });
  } else {
    const tier = spawned.cell - 1;
    events.push({ type: "spawn", at: spawned.at, tier });
    if ((discovered & bit(tier)) === 0) {
      discovered |= bit(tier);
      events.push({ type: "discover", tier });
    }
  }

  const next: State = {
    board: spawned.board,
    rng: spawned.rng,
    moves,
    score: state.score + slid.gained,
    top: topOf(spawned.board, state.top),
    discovered,
    catalysts,
  };
  if (!hasWon(state) && hasWon(next)) events.push({ type: "win" });
  if (isOver(next)) events.push({ type: "over" });
  return { state: next, events };
};

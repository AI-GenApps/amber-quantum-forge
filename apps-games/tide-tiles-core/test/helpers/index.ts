import { rngFrom } from "@web-games/arcade-contract";
import { applyMove, legalMoves, type Move, newGame, type State } from "../../src/index";

/** A state from four rows of four tiers (0 is empty). */
export const board = (rows: readonly (readonly number[])[], extra: Partial<State> = {}): State => {
  const cells = rows.flat();
  if (cells.length !== 16) throw new Error("a board has 16 cells");
  return {
    rng: rngFrom(7),
    board: cells,
    swipes: 0,
    tide: 0,
    score: 0,
    top: Math.max(...cells),
    ...extra,
  };
};

export const rows = (state: State): number[][] =>
  [0, 1, 2, 3].map((r) => state.board.slice(r * 4, r * 4 + 4));

export const UP = 0 as Move;
export const RIGHT = 1 as Move;
export const DOWN = 2 as Move;
export const LEFT = 3 as Move;

/** Plays until the game is over or `limit` moves; `pick` chooses among the legal moves. */
export const play = (
  seed: number,
  pick: (legal: readonly Move[], turn: number, state: State) => Move,
  limit = 5000,
): { moves: Move[]; states: State[]; final: State } => {
  let state = newGame(seed);
  const moves: Move[] = [];
  const states = [state];
  while (moves.length < limit) {
    const legal = legalMoves(state);
    if (legal.length === 0) break;
    const move = pick(legal, moves.length, state);
    state = applyMove(state, move).state;
    moves.push(move);
    states.push(state);
  }
  return { moves, states, final: state };
};

/** A deterministic pseudo-random policy that does not touch the game's own generator. */
export const scrambled =
  (salt: number) =>
  (legal: readonly Move[], turn: number): Move =>
    legal[((turn * 2654435761 + salt * 40503) % legal.length) >>> 0] as Move;

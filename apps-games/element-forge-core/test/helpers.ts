import { rngFrom, rngInt } from "@web-games/arcade-contract";
import {
  applyMove,
  CATALYST,
  DOWN,
  type ForgeEvent,
  isOver,
  LEFT,
  legalMoves,
  type Move,
  newGame,
  RIGHT,
  type State,
  UP,
} from "../src/index";

export const C = CATALYST;

/** A state on a hand-made board; rows are written as in the picture, 0 = empty, tier + 1, C = catalyst. */
export const stateOf = (rows: number[][], overrides: Partial<State> = {}): State => {
  const board = rows.flat();
  if (board.length !== 16) throw new Error("a board has 16 cells");
  const top = board.reduce((t, cell) => (cell >= 1 && cell <= 12 ? Math.max(t, cell - 1) : t), 0);
  const discovered = board.reduce(
    (mask, cell) => (cell >= 1 && cell <= 12 ? mask | (1 << (cell - 1)) : mask),
    0,
  );
  return { board, rng: 1234, moves: 0, score: 0, top, discovered, catalysts: 0, ...overrides };
};

export const rows = (state: State): number[][] =>
  [0, 1, 2, 3].map((r) => state.board.slice(r * 4, r * 4 + 4));

/** A board that is stuck: no equal neighbours and no catalyst next to a material. */
export const STUCK_ROWS = [
  [1, 2, 1, 2],
  [2, 1, 2, 1],
  [1, 2, 1, 2],
  [2, 1, 2, 1],
];

export type Policy = (state: State, legal: readonly Move[]) => Move;

/** Prefers down, left, right, up: keeps the big tiles in a corner and lasts a long time. */
export const cornerBot: Policy = (_state, legal) => {
  for (const move of [DOWN, LEFT, RIGHT, UP]) if (legal.includes(move)) return move;
  throw new Error("no legal move");
};

/** A seeded random player. */
export const randomBot = (seed: number): Policy => {
  let rng = rngFrom(seed ^ 0x9e3779b9);
  return (_state, legal) => {
    const draw = rngInt(rng, legal.length);
    rng = draw.state;
    return legal[draw.value] as Move;
  };
};

export interface Played {
  readonly seed: number;
  readonly moves: Move[];
  readonly states: State[];
  readonly events: ForgeEvent[][];
  readonly final: State;
}

/** Plays from a seed until the game ends or `maxMoves` is reached. */
export const play = (seed: number, policy: Policy = cornerBot, maxMoves = 5000): Played => {
  let state = newGame(seed);
  const moves: Move[] = [];
  const states: State[] = [state];
  const events: ForgeEvent[][] = [];
  while (!isOver(state) && moves.length < maxMoves) {
    const move = policy(state, legalMoves(state));
    const step = applyMove(state, move);
    state = step.state;
    moves.push(move);
    states.push(state);
    events.push([...step.events]);
  }
  return { seed, moves, states, events, final: state };
};

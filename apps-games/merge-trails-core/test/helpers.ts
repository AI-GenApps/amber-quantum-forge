import { rngInt } from "@web-games/arcade-contract";
import {
  applyMove,
  type GameMode,
  isOver,
  legalMoves,
  type Move,
  newGame,
  type Options,
  parseRows,
  rowsOf,
  type State,
  type TrailEvent,
} from "../src/index";

/** A state on a board written like a level map; everything else defaults to a fresh game. */
export const stateOf = (
  rows: readonly string[],
  extra: Partial<State> & { mode?: GameMode } = {},
): State => {
  const size = rows.length;
  return {
    mode: "endless",
    level: 0,
    size,
    cells: parseRows(rows, size),
    rng: 7,
    moves: 0,
    score: 0,
    best: 0,
    status: "playing",
    stars: 0,
    ...extra,
  };
};

export const rowsOfState = (state: State): string[] => rowsOf(state.cells, state.size);

export const U = 0;
export const R = 1;
export const D = 2;
export const L = 3;

export interface Played {
  readonly seed: number;
  readonly options: Options;
  readonly moves: Move[];
  readonly states: State[];
  readonly events: TrailEvent[][];
}

/** Plays random legal moves (seeded) until the game ends or `maxMoves` is reached. */
export const randomGame = (seed: number, options: Options, maxMoves = 200): Played => {
  let state = newGame(seed, options);
  let rng = (seed ^ 0x9e3779b9) >>> 0;
  const played: Played = { seed, options, moves: [], states: [state], events: [] };
  while (!isOver(state) && played.moves.length < maxMoves) {
    const legal = legalMoves(state);
    const pick = rngInt(rng, legal.length);
    rng = pick.state;
    const move = legal[pick.value] as Move;
    const step = applyMove(state, move);
    state = step.state;
    played.moves.push(move);
    played.states.push(state);
    played.events.push([...step.events]);
  }
  return played;
};

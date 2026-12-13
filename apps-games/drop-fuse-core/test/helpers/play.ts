import { rngFrom, rngInt } from "@web-games/arcade-contract";
import type { DropFuseEvent, Move, State } from "../../src/index";
import { applyMove, isOver, legalMoves, newGame } from "../../src/index";

/** A state built from a column layout (bottom up). The layout must be stable (no equal neighbours). */
export const stateWith = (
  cols: readonly (readonly number[])[],
  queue: readonly number[],
  extra: Partial<State> = {},
): State => {
  const base = newGame(1);
  const top = Math.max(0, ...cols.flat());
  return { ...base, cols, queue, highest: top, ...extra };
};

export type Policy = (state: State, index: number) => Move;

export const firstColumn: Policy = () => 0;

/** A seeded pseudo-random column choice. */
export const randomPolicy = (seed: number): Policy => {
  let rng = rngFrom((seed ^ 0x9e3779b9) >>> 0);
  return () => {
    const draw = rngInt(rng, 5);
    rng = draw.state;
    return draw.value;
  };
};

const tallest = (state: State): number => Math.max(...state.cols.map((c) => c.length));

/** One-ply greedy: most points, then the lowest stack; avoids the fatal drop when it can. */
export const greedyPolicy: Policy = (state) => {
  let best = 0;
  let bestKey = Number.NEGATIVE_INFINITY;
  for (const move of legalMoves(state)) {
    const next = applyMove(state, move).state;
    const key = next.over
      ? Number.NEGATIVE_INFINITY
      : (next.score - state.score) * 100 - tallest(next);
    if (key > bestKey) {
      bestKey = key;
      best = move;
    }
  }
  return best;
};

export interface Played {
  readonly state: State;
  readonly moves: Move[];
  readonly events: DropFuseEvent[][];
  readonly states: State[];
}

/** Plays until the game ends or `maxMoves` is reached, recording every step. */
export const play = (seed: number, policy: Policy, maxMoves = 500): Played => {
  let state = newGame(seed);
  const moves: Move[] = [];
  const events: DropFuseEvent[][] = [];
  const states: State[] = [state];
  while (!isOver(state) && moves.length < maxMoves) {
    const move = policy(state, moves.length);
    const step = applyMove(state, move);
    state = step.state;
    moves.push(move);
    events.push([...step.events]);
    states.push(state);
  }
  return { state, moves, events, states };
};

export const deepFreeze = <T>(value: T): T => {
  if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
};

export const tileCount = (state: State): number => state.cols.reduce((n, c) => n + c.length, 0);

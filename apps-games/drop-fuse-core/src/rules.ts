import {
  IllegalMoveError,
  type RngState,
  rngFrom,
  type Seed,
  type StepResult,
} from "@web-games/arcade-contract";
import { copyCols, resolve } from "./board";
import { COLS, DROP_POINTS, QUEUE_LENGTH, ROWS, WIN_TIER } from "./constants";
import { drawTile } from "./spawn";
import type { DropFuseEvent, Move, State } from "./types";

/** A fresh game: an empty board and a full queue drawn from the seed. */
export const newGame = (seed: Seed): State => {
  let rng: RngState = rngFrom(seed);
  const queue: number[] = [];
  for (let i = 0; i < QUEUE_LENGTH; i += 1) {
    const draw = drawTile(rng, 0);
    queue.push(draw.value);
    rng = draw.state;
  }
  return {
    rng,
    cols: Array.from({ length: COLS }, () => []),
    queue,
    score: 0,
    moves: 0,
    highest: 0,
    bestChain: 0,
    lastChain: 0,
    won: false,
    over: false,
  };
};

export const isOver = (state: State): boolean => state.over;

/** Every column is a legal drop until the game ends; the drop that overflows ends it. */
export const legalMoves = (state: State): readonly Move[] =>
  state.over ? [] : Array.from({ length: COLS }, (_, column) => column);

export const scoreOf = (state: State): number => state.score;
export const bestOf = (state: State): number => state.highest;

/** The row the next tile lands on in `column`; `ROWS` means it overflows unless it fuses. */
export const landingRow = (state: State, column: number): number =>
  (state.cols[column] as readonly number[]).length;

export const applyMove = (state: State, move: Move): StepResult<State, DropFuseEvent> => {
  if (state.over) throw new IllegalMoveError("the game is over");
  if (!Number.isInteger(move) || move < 0 || move >= COLS) {
    throw new IllegalMoveError(`not a column: ${String(move)}`);
  }
  const cols = copyCols(state.cols);
  const tier = state.queue[0] as number;
  const row = (cols[move] as number[]).length;
  (cols[move] as number[]).push(tier);
  const events: DropFuseEvent[] = [{ type: "drop", column: move, row, tier }];

  const resolution = resolve(cols, { col: move, row }, Math.max(state.highest, tier));
  events.push(...resolution.events);
  if (resolution.links > 1) {
    events.push({ type: "chain", links: resolution.links, points: resolution.points });
  }
  if (resolution.highest > state.highest && resolution.highest > tier) {
    events.push({ type: "milestone", tier: resolution.highest });
  }

  // Only the landing column can stand above ROWS: fusing and gravity never add height.
  const column = cols[move] as number[];
  const overflowed = column.length > ROWS;
  if (overflowed) events.push({ type: "overflow", column: move, tier: column.pop() as number });

  const won = state.won || resolution.highest >= WIN_TIER;
  if (won && !state.won) events.push({ type: "win" });
  const score = state.score + resolution.points + (overflowed ? 0 : DROP_POINTS);
  if (overflowed) events.push({ type: "gameOver", score });

  const draw = drawTile(state.rng, resolution.highest);
  const next: State = {
    rng: draw.state,
    cols,
    queue: [...state.queue.slice(1), draw.value],
    score,
    moves: state.moves + 1,
    highest: resolution.highest,
    bestChain: Math.max(state.bestChain, resolution.links),
    lastChain: resolution.links,
    won,
    over: overflowed,
  };
  return { state: next, events };
};

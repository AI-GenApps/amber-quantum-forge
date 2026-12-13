import { rngInt } from "@web-games/arcade-contract";
import { canSlide } from "./board";
import { spawnTile } from "./spawn";
import { EMPTY, ICE, KEY, LOCK, STONE } from "./types";

export const DAILY_SIZE = 5;
const DAILY_ATTEMPTS = 64;

export interface GeneratedBoard {
  readonly cells: number[];
  readonly rng: number;
}

/** The cells of `count` in a seeded shuffle (Fisher-Yates over the free cells). */
const shuffled = (count: number, rng: number): { order: number[]; rng: number } => {
  const order = Array.from({ length: count }, (_, i) => i);
  let state = rng;
  for (let i = count - 1; i > 0; i -= 1) {
    const draw = rngInt(state, i + 1);
    state = draw.state;
    const j = draw.value;
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return { order, rng: state };
};

const hasMove = (cells: readonly number[]): boolean =>
  [0, 1, 2, 3].some((direction) => canSlide(cells, DAILY_SIZE, direction));

/**
 * The obstacle layout of a daily board: two or three stones, two ice cells, one lock and one key
 * tile on seeded cells, then two starting tiles. A layout with no legal first move is redrawn, so
 * a daily board is always playable. Same seed, same board, for every player.
 */
export const generateDailyBoard = (seed: number): GeneratedBoard => {
  let rng = seed;
  let board: GeneratedBoard = { cells: new Array<number>(DAILY_SIZE ** 2).fill(EMPTY), rng };
  for (let attempt = 0; attempt < DAILY_ATTEMPTS; attempt += 1) {
    const shuffle = shuffled(DAILY_SIZE ** 2, rng);
    const extra = rngInt(shuffle.rng, 2);
    rng = extra.state;
    const stones = 2 + extra.value;
    const kinds = [...new Array<number>(stones).fill(STONE), ICE, ICE, LOCK, KEY];
    const cells = new Array<number>(DAILY_SIZE ** 2).fill(EMPTY);
    kinds.forEach((kind, i) => {
      cells[shuffle.order[i] as number] = kind;
    });
    const first = spawnTile(cells, rng, [1, 1, 2]);
    const second = spawnTile(first.cells, first.rng, [1, 1, 2]);
    rng = second.rng;
    board = { cells: second.cells, rng };
    if (hasMove(board.cells)) return board;
  }
  return board;
};

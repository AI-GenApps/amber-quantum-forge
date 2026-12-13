import { rngFrom, rngInt } from "@web-games/arcade-contract";
import {
  applyMove,
  CELL_COUNT,
  CELLS,
  cellIndex,
  type Direction,
  type HexEvent,
  legalMoves,
  type Move,
  neighbor,
  type State,
} from "../src/index";

/** A board from `[q, r, tier]` triples; every other cell is empty. */
export const board = (tiles: readonly (readonly [number, number, number])[]): number[] => {
  const cells = new Array<number>(CELL_COUNT).fill(0);
  for (const [q, r, tier] of tiles) {
    const index = cellIndex(q, r);
    if (index < 0) throw new Error(`off the board: ${q},${r}`);
    cells[index] = tier;
  }
  return cells;
};

export const at = (cells: readonly number[], q: number, r: number): number =>
  cells[cellIndex(q, r)] as number;

/** Tiers of a board that is full and has no two equal neighbours (a proper 3-colouring). */
export const stuckBoard = (): number[] => CELLS.map(({ q, r }) => ((((q - r) % 3) + 3) % 3) + 1);

export interface Played {
  readonly seed: number;
  readonly moves: Move[];
  readonly states: State[];
  readonly events: HexEvent[][];
}

/** Plays random legal moves (from a seeded generator) until the game ends or `cap` moves. */
export const playRandom = (start: State, seed: number, cap = 6000): Played => {
  let pick = rngFrom(seed ^ 0x9e3779b9);
  let state = start;
  const played: Played = { seed, moves: [], states: [state], events: [] };
  while (played.moves.length < cap) {
    const legal = legalMoves(state);
    if (legal.length === 0) break;
    const draw = rngInt(pick, legal.length);
    pick = draw.state;
    const move = legal[draw.value] as Move;
    const step = applyMove(state, move);
    state = step.state;
    played.moves.push(move);
    played.states.push(state);
    played.events.push([...step.events]);
  }
  return played;
};

const equalPairs = (cells: readonly number[]): [number, Direction][] => {
  const pairs: [number, Direction][] = [];
  cells.forEach((tier, index) => {
    for (const direction of [0, 1, 2] as const) {
      const other = neighbor(index, direction);
      if (other !== -1 && cells[other] === tier) pairs.push([index, direction]);
    }
  });
  return pairs;
};

/** A full board with exactly one pair of equal neighbours: the pair's cell and line direction. */
export const onePairBoard = (): { cells: number[]; index: number; direction: Direction } => {
  for (let index = 0; index < CELL_COUNT; index += 1) {
    for (const direction of [0, 1, 2, 3, 4, 5] as const) {
      const other = neighbor(index, direction);
      if (other === -1) continue;
      const cells = stuckBoard();
      cells[index] = cells[other] as number;
      const pairs = equalPairs(cells);
      if (pairs.length === 1) {
        const [first, dir] = pairs[0] as [number, Direction];
        return { cells, index: first, direction: dir };
      }
    }
  }
  throw new Error("no board with exactly one pair");
};

import type { Rng } from "@web-games/kit";
import { CELLS, LINE, SIZE } from "./rules";

/** Every run of five cells on the board. */
export const WINDOWS: readonly (readonly number[])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
].flatMap(([dx = 0, dy = 0]) =>
  Array.from({ length: CELLS }, (_, cell) => cell).flatMap((cell) => {
    const x = cell % SIZE;
    const y = Math.floor(cell / SIZE);
    const endX = x + dx * (LINE - 1);
    const endY = y + dy * (LINE - 1);
    if (endX < 0 || endX >= SIZE || endY >= SIZE) return [];
    return [Array.from({ length: LINE }, (_, i) => (y + dy * i) * SIZE + x + dx * i)];
  }),
);

const THROUGH: readonly (readonly number[])[] = Array.from({ length: CELLS }, (_, cell) =>
  WINDOWS.flatMap((five, id) => (five.includes(cell) ? [id] : [])),
);

/** The cells within two points of each cell. */
const NEAR: readonly (readonly number[])[] = Array.from({ length: CELLS }, (_, cell) =>
  Array.from({ length: CELLS }, (_, other) => other).filter(
    (other) =>
      other !== cell &&
      Math.abs((other % SIZE) - (cell % SIZE)) <= 2 &&
      Math.abs(Math.floor(other / SIZE) - Math.floor(cell / SIZE)) <= 2,
  ),
);

const FIVE = 10_000_000;
/** What a point is worth by the stones already in one of its fives. */
const ATTACK = [1, 10, 90, 900, 1_000_000];
const DEFEND = [0, 8, 70, 700, 100_000];
/** What a five is worth to the side to move, and to the side that has just moved. */
const MOVER = [0, 2, 30, 100, 0];
const WAITER = [0, 2, 40, 400, 2000];

const BREADTH = 10;
const DEPTH = 4;
const BUDGET = 4_000;

/** Stones in every five, kept up to date as stones are placed and taken back. */
export class Position {
  readonly cells = Array<number>(CELLS).fill(0);
  private readonly counts = [new Int8Array(WINDOWS.length), new Int8Array(WINDOWS.length)] as const;
  private readonly near = new Int16Array(CELLS);
  private stones = 0;

  constructor(cells: readonly number[]) {
    for (const [cell, mark] of cells.entries()) if (mark) this.place(cell, mark);
  }

  place(cell: number, mark: number): void {
    this.cells[cell] = mark;
    this.stones++;
    const counts = this.counts[mark - 1] as Int8Array;
    for (const id of THROUGH[cell] as number[]) (counts[id] as number)++;
    for (const other of NEAR[cell] as number[]) (this.near[other] as number)++;
  }

  take(cell: number): void {
    const counts = this.counts[(this.cells[cell] as number) - 1] as Int8Array;
    this.cells[cell] = 0;
    this.stones--;
    for (const id of THROUGH[cell] as number[]) (counts[id] as number)--;
    for (const other of NEAR[cell] as number[]) (this.near[other] as number)--;
  }

  /** Empty points within two of a stone; the centre on an empty board. */
  candidates(): number[] {
    if (!this.stones) return [(CELLS - 1) / 2];
    const found: number[] = [];
    for (let cell = 0; cell < CELLS; cell++)
      if (!this.cells[cell] && this.near[cell]) found.push(cell);
    // Only reachable when every point near a stone is taken.
    return found.length ? found : this.cells.flatMap((mark, cell) => (mark ? [] : [cell]));
  }

  value(cell: number, mark: number): number {
    const own = this.counts[mark - 1] as Int8Array;
    const rival = this.counts[2 - mark] as Int8Array;
    let sum = 0;
    for (const id of THROUGH[cell] as number[]) {
      const a = own[id] as number;
      const b = rival[id] as number;
      if (!b) sum += ATTACK[a] as number;
      else if (!a) sum += DEFEND[b] as number;
    }
    return sum;
  }

  /** True when a stone of `mark` on the empty `cell` makes five. */
  wins(cell: number, mark: number): boolean {
    const own = this.counts[mark - 1] as Int8Array;
    return (THROUGH[cell] as number[]).some((id) => own[id] === LINE - 1);
  }

  /** The points by value, best first. */
  best(mark: number, count: number): number[] {
    return this.candidates()
      .map((cell) => [cell, this.value(cell, mark)] as const)
      .sort((a, b) => b[1] - a[1])
      .slice(0, count)
      .map(([cell]) => cell);
  }

  /** The position as the side to move sees it. */
  score(mark: number): number {
    const own = this.counts[mark - 1] as Int8Array;
    const rival = this.counts[2 - mark] as Int8Array;
    let sum = 0;
    for (let id = 0; id < WINDOWS.length; id++) {
      const a = own[id] as number;
      const b = rival[id] as number;
      if (!b) sum += MOVER[a] as number;
      else if (!a) sum -= WAITER[b] as number;
    }
    return sum;
  }

  /**
   * The moves worth searching: a five, else the blocks of a five, else the best points.
   * One pass over the candidates, as this is where hard spends its time.
   */
  moves(mark: number): { won: boolean; cells: number[] } {
    const own = this.counts[mark - 1] as Int8Array;
    const rival = this.counts[2 - mark] as Int8Array;
    const blocks: number[] = [];
    const best: number[] = [];
    const values: number[] = [];
    for (const cell of this.candidates()) {
      let sum = 0;
      let block = false;
      for (const id of THROUGH[cell] as number[]) {
        const a = own[id] as number;
        const b = rival[id] as number;
        if (!b) {
          if (a === LINE - 1) return { won: true, cells: [cell] };
          sum += ATTACK[a] as number;
        } else if (!a) {
          block ||= b === LINE - 1;
          sum += DEFEND[b] as number;
        }
      }
      if (block) blocks.push(cell);
      let at = values.length;
      while (at && (values[at - 1] as number) < sum) at--;
      if (at === BREADTH) continue;
      values.splice(at, 0, sum);
      best.splice(at, 0, cell);
      if (values.length > BREADTH) {
        values.pop();
        best.pop();
      }
    }
    return { won: false, cells: blocks.length ? blocks : best };
  }
}

const SPENT = Symbol("budget");

/** Alpha-beta over the best points, deepening until the depth or the position budget is reached. */
export function search(position: Position, mark: number, rng: Rng, budget = BUDGET): number {
  const root = position.moves(mark);
  let choice = root.cells[0] as number;
  if (root.won || root.cells.length === 1) return choice;
  let used = 0;
  const visit = (cell: number, side: number, depth: number, alpha: number, beta: number) => {
    if (++used > budget) throw SPENT;
    position.place(cell, side);
    try {
      return -negamax(3 - side, depth, -beta, -alpha);
    } finally {
      position.take(cell);
    }
  };
  const negamax = (side: number, depth: number, alpha: number, beta: number): number => {
    const next = position.moves(side);
    // A deeper `depth` is an earlier win, which is worth more.
    if (next.won) return FIVE + depth;
    if (!depth || !next.cells.length) return position.score(side);
    let best = Number.NEGATIVE_INFINITY;
    let floor = alpha;
    for (const cell of next.cells) {
      best = Math.max(best, visit(cell, side, depth - 1, floor, beta));
      floor = Math.max(floor, best);
      if (floor >= beta) break;
    }
    return best;
  };
  let order = root.cells;
  try {
    for (let depth = 2; depth <= DEPTH; depth++) {
      let best = Number.NEGATIVE_INFINITY;
      let equal: number[] = [];
      for (const cell of order) {
        // One below the best, so that an equal move keeps its exact score.
        const score = visit(cell, mark, depth - 1, best - 1, Number.POSITIVE_INFINITY);
        if (score > best) {
          best = score;
          equal = [cell];
        } else if (score === best) equal.push(cell);
      }
      choice = rng.pick(equal);
      order = [choice, ...order.filter((cell) => cell !== choice)];
    }
  } catch (error) {
    if (error !== SPENT) throw error;
  }
  return choice;
}

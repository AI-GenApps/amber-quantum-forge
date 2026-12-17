/**
 * The Snakes & Ladders board: a 10 by 10 grid numbered 1 to 100 in a zig-zag (row 1 runs left to
 * right, row 2 right to left, and so on). The layout is our own numbers.
 */
export const BOARD_SIZE = 10;
export const LAST_SQUARE = BOARD_SIZE * BOARD_SIZE;
export const DIE_SIDES = 6;

export type JumpKind = "ladder" | "snake";

export interface BoardJump {
  readonly kind: JumpKind;
  /** The square that triggers the jump: a ladder foot or a snake head. */
  readonly from: number;
  /** Where the token ends up: a ladder top or a snake tail. */
  readonly to: number;
}

/** Ladders, bottom to top. */
export const LADDERS: readonly (readonly [number, number])[] = [
  [3, 24],
  [8, 30],
  [17, 38],
  [27, 47],
  [34, 55],
  [46, 69],
  [60, 82],
  [75, 95],
];

/** Snakes, head to tail. */
export const SNAKES: readonly (readonly [number, number])[] = [
  [99, 58],
  [91, 53],
  [85, 61],
  [78, 44],
  [70, 49],
  [64, 33],
  [52, 29],
  [41, 15],
];

export const JUMPS: readonly BoardJump[] = [
  ...LADDERS.map(([from, to]): BoardJump => ({ kind: "ladder", from, to })),
  ...SNAKES.map(([from, to]): BoardJump => ({ kind: "snake", from, to })),
];

const JUMP_AT: ReadonlyMap<number, BoardJump> = new Map(JUMPS.map((jump) => [jump.from, jump]));

/** The ladder or snake that starts on a square, if any. */
export const jumpAt = (square: number): BoardJump | null => JUMP_AT.get(square) ?? null;

export interface BoardCell {
  /** 0 is the left column. */
  readonly col: number;
  /** 0 is the bottom row. */
  readonly row: number;
}

/** Column and row of a square (1 to 100). Square 0, the start, sits off the board before column 0. */
export const squareCell = (square: number): BoardCell => {
  if (!Number.isInteger(square) || square < 1 || square > LAST_SQUARE) {
    throw new RangeError(`squareCell: square must be 1 to ${LAST_SQUARE}, got ${square}`);
  }
  const index = square - 1;
  const row = Math.floor(index / BOARD_SIZE);
  const offset = index % BOARD_SIZE;
  return { col: row % 2 === 0 ? offset : BOARD_SIZE - 1 - offset, row };
};

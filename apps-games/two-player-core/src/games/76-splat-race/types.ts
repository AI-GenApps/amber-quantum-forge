import type { PerSeat, Seat } from "../../match/seats";

/** The board: 24 by 42 cells, public to both seats. */
export const BOARD_W = 24;
export const BOARD_H = 42;
export const CELL_COUNT = BOARD_W * BOARD_H;
/** The brush: a disc of this radius, in cells. */
export const BRUSH_RADIUS = 1.6;
/** A round is 45 s at 60 steps a second. */
export const ROUND_STEPS = 2700;
/** Fastest roller speed: 7 cells a second, per fixed step. */
export const MAX_SPEED = 7 / 60;

/** Cell owners on the board. */
export const EMPTY = 0;
export const COLOURS: Readonly<Record<Seat, 1 | 2>> = { p1: 1, p2: 2 };

export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The stick in the seat's own frame, as the shell's joystick gives it: -1 to 1, y grows downward,
 * so "up" (negative y) is toward the rival for both seats. `{ x: 0, y: 0 }` is a released finger.
 */
export interface SplatAction extends Point {
  readonly type: "stick";
}

export interface SplatState {
  /** Fixed steps played in this round. */
  readonly tick: number;
  /** Cell owners, row by row (index `y * BOARD_W + x`): 0 empty, 1 seat 1, 2 seat 2. */
  readonly board: Uint8Array;
  /** The step each cell was last painted on (0 for never). */
  readonly stamp: Uint16Array;
  /** Roller centres in board cell units; seat 1 starts at the bottom, seat 2 at the top. */
  readonly rollers: PerSeat<Point>;
  /** The held stick of each seat, in its own frame. */
  readonly sticks: PerSeat<Point>;
  /** Painted cells per seat. */
  readonly cells: PerSeat<number>;
  /** True once the 45 s have run out. */
  readonly done: boolean;
}

export interface SplatView {
  readonly you: Seat;
  readonly tick: number;
  readonly remaining: number;
  readonly board: Uint8Array;
  readonly stamp: Uint16Array;
  readonly rollers: PerSeat<Point>;
  /** This seat's own held stick (seat frame). */
  readonly stick: Point;
  readonly cells: PerSeat<number>;
  /** Painted cells as a share of the board, per seat. */
  readonly shares: PerSeat<number>;
  readonly done: boolean;
}

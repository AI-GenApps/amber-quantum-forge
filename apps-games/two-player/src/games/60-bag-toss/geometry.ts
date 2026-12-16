import type { Seat } from "@web-games/two-player-core";
import {
  BOARD_HALF_LENGTH,
  FAR_END,
  LINE_Y,
  type TossResult,
} from "@web-games/two-player-core/games/60-bag-toss";

/**
 * Board units in a seat's own frame: the hole is the origin, this seat throws up (towards
 * negative y) from the foul line at y = 67, and the rival's side of the board is at the top.
 */
export const U_TOP = -(FAR_END - LINE_Y) - 5;
export const U_BOTTOM = LINE_Y + 25;
/** The throwing circle, in units. */
export const CIRCLE = { x: 0, y: LINE_Y + 13, r: 9 } as const;
/** Steps a bag takes to arrive at its landing spot. */
export const ARRIVE_TICKS = 24;
/** The swipe may start in the lower share of the seat's half. */
export const START_SHARE = 0.4;

export interface BoardLayout {
  /** Pixels per board unit. */
  readonly scale: number;
  readonly cx: number;
  readonly top: number;
  readonly stripHeight: number;
  readonly footHeight: number;
}

export const boardLayout = (size: { width: number; height: number }): BoardLayout => {
  const stripHeight = 58;
  const footHeight = 30;
  const free = Math.max(120, size.height - stripHeight - footHeight);
  const scale = Math.max(1.2, Math.min(free / (U_BOTTOM - U_TOP), (size.width - 150) / 36));
  return {
    scale,
    cx: size.width / 2,
    top: stripHeight + (free - (U_BOTTOM - U_TOP) * scale) / 2,
    stripHeight,
    footHeight,
  };
};

/** A point in a seat's own frame, in board units, as pixels in the seat region. */
export const toPixels = (layout: BoardLayout, x: number, y: number): { x: number; y: number } => ({
  x: layout.cx + x * layout.scale,
  y: layout.top + (y - U_TOP) * layout.scale,
});

/** The world frame is seat 1's; seat 2 sees it turned half a turn. */
export const inSeatFrame = (
  seat: Seat,
  point: { x: number; y: number },
): { x: number; y: number } => (seat === "p1" ? point : { x: -point.x, y: -point.y });

/** Where a bag thrown by `thrower` starts its flight, in the viewing seat's frame. */
export const originFor = (viewer: Seat, thrower: Seat): { x: number; y: number } => {
  const own = { x: CIRCLE.x, y: CIRCLE.y };
  return viewer === thrower ? own : { x: -own.x, y: -own.y };
};

/** Whether a touch at this seat-frame point may start a swipe: the lower 40% of the seat's half. */
export const canStartAt = (size: { height: number }, point: { y: number }): boolean =>
  point.y >= size.height * (1 - START_SHARE);

export const flightProgress = (tick: number, start: number, still: boolean): number =>
  still ? 1 : Math.min(1, Math.max(0, (tick - start) / ARRIVE_TICKS));

export const RESULT_TEXT: Readonly<Record<TossResult, string>> = {
  board: "On the board",
  hole: "In the hole!",
  short: "Fell short",
  long: "Sailed past",
  side: "Off the rail",
  lost: "Time is up",
  off: "Slid off",
};

/** Whether the toss never reached the board. */
export const missed = (result: TossResult): boolean =>
  result === "short" || result === "long" || result === "side" || result === "lost";

export const BOARD_LENGTH = BOARD_HALF_LENGTH * 2;

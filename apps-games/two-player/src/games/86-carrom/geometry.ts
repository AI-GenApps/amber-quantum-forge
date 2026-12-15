import type { Point } from "@web-games/two-player-core";
import {
  BASE_INSET,
  BASE_LEFT,
  BASE_LENGTH,
  type PieceView,
  SIZE,
  STRIKER_RADIUS,
} from "@web-games/two-player-core/games/86-carrom";

/**
 * The picture, in board units: the 100 by 100 board, a frame round it, side columns for the
 * counters and the striker slider under the board.
 */
export const VB = { x: -20, y: -4, w: 140, h: 126 } as const;

/** The slider bar under the board: a groove as long as the baseline, plus a margin for the thumb. */
export const SLIDER = { y: 113, left: BASE_LEFT - 8, right: BASE_LEFT + BASE_LENGTH + 8 } as const;

/** The seat's own baseline in its own frame: its side is the bottom of the board. */
export const BASE_Y = SIZE - BASE_INSET;

/** A press this close to the striker (board units) grabs it: a thumb is wider than a striker. */
export const GRAB_RADIUS = STRIKER_RADIUS * 2.3;
/** How far from the baseline slot, or the slider groove, a press still slides the striker. */
export const SLIDE_BAND = 6;

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** The element's own box when it has one, otherwise the seat's size (tests, first paint). */
export const boxOf = (element: HTMLElement | null, fallback: Box): Box =>
  element && element.clientWidth > 0 && element.clientHeight > 0
    ? { width: element.clientWidth, height: element.clientHeight }
    : fallback;

/**
 * Where the element's top left sits in the seat's face (the frame the shell reports touches in).
 * Layout offsets ignore the half-turn of the top seat, so this holds for both seats.
 */
export const originOf = (element: HTMLElement | null): Point => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && !node.classList.contains("duo-face")) {
    x += node.offsetLeft ?? 0;
    y += node.offsetTop ?? 0;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

/** The svg is drawn "meet" in its box: one scale, centred. */
const framing = (box: Box): { scale: number; left: number; top: number } => {
  const scale = Math.max(0.01, Math.min(box.width / VB.w, box.height / VB.h));
  return { scale, left: (box.width - VB.w * scale) / 2, top: (box.height - VB.h * scale) / 2 };
};

/** A point of the seat's frame (pixels) as a board point (units). */
export const seatToBoard = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: (point.x - origin.x - left) / scale + VB.x,
    y: (point.y - origin.y - top) / scale + VB.y,
  };
};

/** A board point (units) as a point of the seat's frame (pixels), for sparks and tests. */
export const boardToSeat = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: origin.x + left + (point.x - VB.x) * scale,
    y: origin.y + top + (point.y - VB.y) * scale,
  };
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** The striker's place along the baseline, 0 to 1 in the seat's frame, for a board x. */
export const slideFraction = (x: number): number => clamp01((x - BASE_LEFT) / BASE_LENGTH);

/** The board x of a place along the baseline. */
export const baselineX = (fraction: number): number => BASE_LEFT + BASE_LENGTH * clamp01(fraction);

/** True when a press at `at` is on the baseline slot or the slider groove (and not on the striker). */
export const onSlideTrack = (at: Point): boolean => {
  const along = at.x >= BASE_LEFT - SLIDE_BAND && at.x <= BASE_LEFT + BASE_LENGTH + SLIDE_BAND;
  if (!along) return false;
  return Math.abs(at.y - BASE_Y) <= SLIDE_BAND || Math.abs(at.y - SLIDER.y) <= SLIDE_BAND;
};

export const nearStriker = (striker: Point, at: Point): boolean =>
  Math.hypot(striker.x - at.x, striker.y - at.y) <= GRAB_RADIUS;

/** The pull from the striker to the finger, in board units. */
export const pullBetween = (striker: Point, finger: Point): { dx: number; dy: number } => ({
  dx: finger.x - striker.x,
  dy: finger.y - striker.y,
});

/** Pieces still on the board (a potted one is not drawn). */
export const onBoard = (pieces: readonly PieceView[]): readonly PieceView[] =>
  pieces.filter((p) => !p.down);

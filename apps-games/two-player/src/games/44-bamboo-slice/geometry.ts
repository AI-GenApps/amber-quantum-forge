import type { Point } from "@web-games/two-player-core";
import {
  CANE_PITCH,
  CANE_W,
  CANE_X0,
  OWN_ROW_Y,
  RIVAL_ROW_Y,
} from "@web-games/two-player-core/games/44-bamboo-slice";

/** The picture: the 100 by 160 field plus a margin of dirt, drawn upright in the seat's own frame. */
export const VB = { x: -24, y: -6, w: 148, h: 172 } as const;

/** How far from the rest circle a press still grabs the star, in field units (generous for a thumb). */
export const GRAB_RADIUS = 26;

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** The field element's own box when it has one, otherwise the seat's size (tests, first paint). */
export const boxOf = (element: HTMLElement | null, fallback: Box): Box =>
  element && element.clientWidth > 0 && element.clientHeight > 0
    ? { width: element.clientWidth, height: element.clientHeight }
    : fallback;

/**
 * Where the field element's top left sits in the seat's face (the frame the shell reports touches
 * in). Layout offsets ignore the half-turn of the top seat, so this holds for both seats.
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

/** A point of the seat's frame (pixels) as a field point (units). */
export const seatToField = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: (point.x - origin.x - left) / scale + VB.x,
    y: (point.y - origin.y - top) / scale + VB.y,
  };
};

/** A field point (units) as a point of the seat's frame (pixels), for sparks. */
export const fieldToSeat = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: origin.x + left + (point.x - VB.x) * scale,
    y: origin.y + top + (point.y - VB.y) * scale,
  };
};

export type RowKind = "own" | "rival";

export const rowY = (row: RowKind): number => (row === "own" ? OWN_ROW_Y : RIVAL_ROW_Y);

export const caneLeft = (index: number): number => CANE_X0 + index * CANE_PITCH;
export const caneMiddle = (index: number): number => caneLeft(index) + CANE_W / 2;

/** The rest circle for the seat that throws (its own frame) and, turned, for the seat that waits. */
export const restOf = (yourTurn: boolean): Point =>
  yourTurn ? { x: 50, y: 110 } : { x: 50, y: 50 };

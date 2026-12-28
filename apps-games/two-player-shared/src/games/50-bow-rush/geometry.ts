import { LANE_WIDTH, ROWS } from "@web-games/two-player-core/games/50-bow-rush";

/** The seat's picture: a hud band on top, then the lane (390 wide like the core's lane). */
export const VIEW_W = LANE_WIDTH;
export const VIEW_H = 410;
/** Height of the band at the top that holds the target counts. */
export const HUD_H = 50;
/** The bow sits this far down the picture; rows are measured up from it. */
export const BOW_Y = 350;
/** Half of the bow's width and the most the string is pulled back. */
export const BOW_HALF = 34;
export const PULL_MAX = 16;

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** Picture y of a target row (0 to 2). */
export const rowY = (row: number): number => BOW_Y - (ROWS[row]?.height ?? 0);

const frameOf = (box: Box): { scale: number; left: number; top: number } => {
  const scale = Math.max(0.01, Math.min(box.width / VIEW_W, box.height / VIEW_H));
  return { scale, left: (box.width - VIEW_W * scale) / 2, top: (box.height - VIEW_H * scale) / 2 };
};

export interface Origin {
  readonly x: number;
  readonly y: number;
}

/**
 * Where the svg's top left sits in the seat's face (the frame the shell reports touches in). Layout
 * offsets ignore the half-turn of the top seat, so this holds for both seats.
 */
export const originOf = (svg: SVGSVGElement | null): Origin => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = svg?.parentElement ?? null;
  while (node && !node.classList.contains("duo-face")) {
    x += node.offsetLeft ?? 0;
    y += node.offsetTop ?? 0;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

/** A finger's x in the seat's upright frame as an x in the lane, kept inside the lane. */
export const laneXFromSeat = (seatX: number, box: Box, origin: Origin = { x: 0, y: 0 }): number => {
  const { scale, left } = frameOf(box);
  return Math.min(VIEW_W, Math.max(0, (seatX - origin.x - left) / scale));
};

/** Where a picture point lands in the seat's frame, in pixels (for sparks and sounds). */
export const seatPointOf = (
  box: Box,
  x: number,
  y: number,
  origin: Origin = { x: 0, y: 0 },
): { x: number; y: number } => {
  const { scale, left, top } = frameOf(box);
  return { x: origin.x + left + x * scale, y: origin.y + top + y * scale };
};

/** The size the picture is drawn at: the svg's own box when it has one, else the seat's size. */
export const boxOf = (svg: SVGSVGElement | null, fallback: Box): Box =>
  svg && svg.clientWidth > 0 && svg.clientHeight > 0
    ? { width: svg.clientWidth, height: svg.clientHeight }
    : fallback;

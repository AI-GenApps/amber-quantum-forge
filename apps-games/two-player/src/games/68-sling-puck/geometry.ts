import type { Point } from "@web-games/two-player-core";
import { HEIGHT, PUCK_RADIUS, WIDTH } from "@web-games/two-player-core/games/68-sling-puck";

/** The picture: the 100 by 170 rink plus a margin on each side for the badges. */
export const VB = { x: -34, y: -4, w: 168, h: 178 } as const;

/** A press grabs the nearest own puck within this many rink units (a thumb is wider than a puck). */
export const GRAB_RADIUS = PUCK_RADIUS * 1.9;

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** The rink element's own box when it has one, otherwise the seat's size (tests, first paint). */
export const boxOf = (element: HTMLElement | null, fallback: Box): Box =>
  element && element.clientWidth > 0 && element.clientHeight > 0
    ? { width: element.clientWidth, height: element.clientHeight }
    : fallback;

/**
 * Where the rink element's top left sits in the seat's face (the frame the shell reports touches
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

/** A point of the seat's frame (pixels) as a rink point (units). */
export const seatToRink = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: (point.x - origin.x - left) / scale + VB.x,
    y: (point.y - origin.y - top) / scale + VB.y,
  };
};

/** A rink point (units) as a point of the seat's frame (pixels), for sparks. */
export const rinkToSeat = (box: Box, origin: Point, point: Point): Point => {
  const { scale, left, top } = framing(box);
  return {
    x: origin.x + left + (point.x - VB.x) * scale,
    y: origin.y + top + (point.y - VB.y) * scale,
  };
};

/** The nearest of `pucks` within `GRAB_RADIUS` of `at`, or null. */
export const puckAt = <P extends Point & { readonly id: number }>(
  pucks: readonly P[],
  at: Point,
): P | null => {
  let best: P | null = null;
  let bestDistance = GRAB_RADIUS;
  for (const puck of pucks) {
    const distance = Math.hypot(puck.x - at.x, puck.y - at.y);
    if (distance <= bestDistance) {
      best = puck;
      bestDistance = distance;
    }
  }
  return best;
};

/** The pull from a puck to the finger, in rink units. */
export const pullBetween = (puck: Point, finger: Point): { dx: number; dy: number } => ({
  dx: finger.x - puck.x,
  dy: finger.y - puck.y,
});

export const RINK = { width: WIDTH, height: HEIGHT } as const;

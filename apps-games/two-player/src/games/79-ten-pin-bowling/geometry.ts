import { PLAY_HALF } from "@web-games/two-player-core/games/79-ten-pin-bowling";

/** The seat's picture is 390 by 410 points; the lane is drawn at a fixed scale inside it. */
export const VIEW_W = 390;
export const VIEW_H = 410;
/** Picture points per lane unit on the main lane. */
export const LANE_SCALE = 1.6;
/** Where the foul line sits and the middle of the lane runs. */
export const FOUL_Y = 336;
export const LANE_CX = 195;
/** The header band on top and the scoreboard strip at the bottom. */
export const HEADER_H = 30;
export const STRIP_Y = 356;
/** The rival's lane, drawn small at the right. */
export const MINI_SCALE = 0.74;
export const MINI_CX = 328;
export const MINI_FOUL_Y = 264;

/** Lane units the ball moves for one picture point of finger travel along the foul line. */
export const PLACE_GAIN = 1 / 6;

export interface Box {
  readonly width: number;
  readonly height: number;
}

export interface Origin {
  readonly x: number;
  readonly y: number;
}

/** A lane point (x across, y up the lane) as a picture point on a lane drawn at `scale`. */
export const onLane = (
  x: number,
  y: number,
  scale = LANE_SCALE,
  cx = LANE_CX,
  foulY = FOUL_Y,
): Origin => ({ x: cx + x * scale, y: foulY - y * scale });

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

/** The size the picture is drawn at: the svg's own box when it has one, else the seat's size. */
export const boxOf = (svg: SVGSVGElement | null, fallback: Box): Box =>
  svg && svg.clientWidth > 0 && svg.clientHeight > 0
    ? { width: svg.clientWidth, height: svg.clientHeight }
    : fallback;

const fitOf = (box: Box): { scale: number; left: number; top: number } => {
  const scale = Math.max(0.01, Math.min(box.width / VIEW_W, box.height / VIEW_H));
  return { scale, left: (box.width - VIEW_W * scale) / 2, top: (box.height - VIEW_H * scale) / 2 };
};

/** Where a picture point lands in the seat's frame, in pixels (for sparks and sounds). */
export const seatPointOf = (box: Box, point: Origin, origin: Origin = { x: 0, y: 0 }): Origin => {
  const fit = fitOf(box);
  return {
    x: origin.x + fit.left + point.x * fit.scale,
    y: origin.y + fit.top + point.y * fit.scale,
  };
};

/** The picture point under a point of the seat's frame (the other way round). */
export const pictureOf = (box: Box, point: Origin, origin: Origin = { x: 0, y: 0 }): Origin => {
  const fit = fitOf(box);
  return {
    x: (point.x - origin.x - fit.left) / fit.scale,
    y: (point.y - origin.y - fit.top) / fit.scale,
  };
};

/** Where a press on the picture puts the ball along the foul line: the finger's side, within the playing width. */
export const placeBall = (pictureX: number): number =>
  Math.max(-PLAY_HALF, Math.min(PLAY_HALF, (pictureX - LANE_CX) * PLACE_GAIN));

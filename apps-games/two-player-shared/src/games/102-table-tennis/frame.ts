import type { Point } from "@web-games/two-player-core";
import {
  BACK_ZONE,
  NET_Y,
  RACKET_RADIUS,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/102-table-tennis";

/**
 * The part of the table one seat sees: the net, its own half and back zone. The rival's half is the
 * other seat's picture across the score bar, so the two read as one table with one ball.
 */
export const VIEW_LEFT = -10;
export const VIEW_RIGHT = TABLE_WIDTH + 10;
export const VIEW_TOP = NET_Y - 3;
const VIEW_BOTTOM = TABLE_LENGTH + BACK_ZONE + 6;

/** Length of the far racket's handle past its blade, and the gap kept between it and the view's edge. */
const HANDLE_REACH = 8.5;
const EDGE_GAP = 2;

/** The rival's racket is whole (blade and handle) inside the view from this table y (seat's own frame) on. */
export const FAR_RACKET_WHOLE_Y = VIEW_TOP + RACKET_RADIUS + HANDLE_REACH + EDGE_GAP;

/** ...and is faded out completely at this y, where the view's edge would cut most of the blade. */
export const FAR_RACKET_GONE_Y = VIEW_TOP + EDGE_GAP * 2;

/**
 * How visible the rival's racket is. The view ends at VIEW_TOP, next to the shell's centre strip,
 * so a racket nearer that edge would be cut off by the strip. It fades out instead of showing
 * half a racket; fully visible while it is whole, and from there to the edge in a few units.
 */
export const farRacketOpacity = (y: number): number =>
  Math.min(1, Math.max(0, (y - FAR_RACKET_GONE_Y) / (FAR_RACKET_WHOLE_Y - FAR_RACKET_GONE_Y)));

/**
 * Maps the seat's own frame (table units, its end line at y = 160) to pixels in its region.
 * `scale` is pixels per unit; (x0, y0) the table point at the region's top-left corner.
 */
export interface TableFrame {
  readonly scale: number;
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
  readonly height: number;
}

export const frameFor = (
  size: { readonly width: number; readonly height: number },
  online = false,
): TableFrame => {
  const width = Math.max(size.width, 1);
  const height = Math.max(size.height, 1);
  if (online) {
    const available = Math.max(1, height - (width < 380 ? 60 : 40));
    const scale = Math.min(
      width / (TABLE_WIDTH + 26),
      available / (TABLE_LENGTH + 2 * (BACK_ZONE + HANDLE_REACH)),
    );
    return {
      width,
      height,
      scale,
      x0: (TABLE_WIDTH - width / scale) / 2,
      y0: NET_Y - available / 2 / scale,
    };
  }
  const scale = Math.min(width / (VIEW_RIGHT - VIEW_LEFT), height / (VIEW_BOTTOM - VIEW_TOP));
  return {
    scale,
    x0: (VIEW_LEFT + VIEW_RIGHT) / 2 - width / scale / 2,
    // The net stays at the top edge; spare height shows more floor behind the own end.
    y0: VIEW_TOP,
    width,
    height,
  };
};

/** A pixel in the seat's region as a point on the table, in the seat's own frame. */
export const toTable = (frame: TableFrame, point: Point): Point => ({
  x: frame.x0 + point.x / frame.scale,
  y: frame.y0 + point.y / frame.scale,
});

/** A table point as a pixel in the seat's region. */
export const toPixel = (frame: TableFrame, point: Point): Point => ({
  x: (point.x - frame.x0) * frame.scale,
  y: (point.y - frame.y0) * frame.scale,
});

export const viewBoxOf = (frame: TableFrame): string =>
  `${frame.x0} ${frame.y0} ${frame.width / frame.scale} ${frame.height / frame.scale}`;

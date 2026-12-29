import type { Point } from "@web-games/two-player-core";
import {
  BAND,
  HALF,
  HEIGHT,
  MOUTH_DEPTH,
  MOUTH_LEFT,
  MOUTH_WIDTH,
  WIDTH,
} from "@web-games/two-player-core/games/105-cash-grab";

/** Table units kept in view: the own half and the middle band past the centre line, plus room for the clock row. */
const VISIBLE_UNITS = HALF + BAND + 50;

/**
 * The window of the table one seat sees, in the seat's own frame: its safe on the bottom edge of
 * the region, the table centred sideways. `scale` is pixels per table unit; `x0`, `y0` the table
 * point at the region's top-left corner.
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
  const scale = online
    ? Math.min(width / (WIDTH + 8), (height - 44) / (HEIGHT + 20))
    : Math.min(width / WIDTH, height / VISIBLE_UNITS);
  return {
    scale,
    x0: WIDTH / 2 - width / scale / 2,
    y0: online ? HALF - (height + 44) / (2 * scale) : HEIGHT - height / scale,
    width,
    height,
  };
};

/** A point in the seat region (pixels, the seat's own frame) as a point on the table. */
export const toTable = (frame: TableFrame, point: Point): Point => ({
  x: frame.x0 + point.x / frame.scale,
  y: frame.y0 + point.y / frame.scale,
});

/** A table point as a pixel in the seat region. */
export const toPixel = (frame: TableFrame, point: Point): Point => ({
  x: (point.x - frame.x0) * frame.scale,
  y: (point.y - frame.y0) * frame.scale,
});

export const viewBoxOf = (frame: TableFrame): string =>
  `${frame.x0} ${frame.y0} ${frame.width / frame.scale} ${frame.height / frame.scale}`;

/** The middle of the seat's own safe mouth, in table units. */
export const MOUTH_CENTRE: Point = {
  x: MOUTH_LEFT + MOUTH_WIDTH / 2,
  y: HEIGHT - MOUTH_DEPTH / 2,
};

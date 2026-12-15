import type { Point } from "@web-games/two-player-core";
import {
  BACK_ZONE,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/102-table-tennis";

/** The part of the table one seat sees: a strip of the rival's half past the net, its own half and back zone. */
export const VIEW_LEFT = -10;
export const VIEW_RIGHT = TABLE_WIDTH + 10;
export const VIEW_TOP = 46;
export const VIEW_BOTTOM = TABLE_LENGTH + BACK_ZONE + 6;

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

export const frameFor = (size: { readonly width: number; readonly height: number }): TableFrame => {
  const width = Math.max(size.width, 1);
  const height = Math.max(size.height, 1);
  const scale = Math.min(width / (VIEW_RIGHT - VIEW_LEFT), height / (VIEW_BOTTOM - VIEW_TOP));
  return {
    scale,
    x0: (VIEW_LEFT + VIEW_RIGHT) / 2 - width / scale / 2,
    y0: VIEW_BOTTOM - height / scale,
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

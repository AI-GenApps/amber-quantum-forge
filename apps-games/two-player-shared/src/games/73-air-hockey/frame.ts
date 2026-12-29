import type { Point } from "@web-games/two-player-core";
import { HALF, HEIGHT, WIDTH } from "@web-games/two-player-core/games/73-air-hockey";

/** Rink units kept in view: the seat's own half. The centre line sits on the top edge. */
const VISIBLE_UNITS = HALF;

/**
 * The window of the rink one seat sees: the centre line sits on the top edge of the region, spare
 * height goes behind the seat's own goal, and the rink is centred sideways. `scale` is pixels per rink unit; `x0`, `y0` the rink point at the
 * region's top-left corner. A pointer in the region maps to the rink with `toRink`.
 */
export interface RinkFrame {
  readonly scale: number;
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
  readonly height: number;
}

export const frameFor = (
  size: { readonly width: number; readonly height: number },
  online = false,
): RinkFrame => {
  const width = Math.max(size.width, 1);
  const height = Math.max(size.height, 1);
  if (online) {
    const available = Math.max(1, height - 40);
    const scale = Math.min(width / (WIDTH + 6), available / (HEIGHT + 16));
    return {
      width,
      height,
      scale,
      x0: (WIDTH - width / scale) / 2,
      y0: HALF - available / 2 / scale,
    };
  }
  const scale = Math.min(width / WIDTH, height / VISIBLE_UNITS);
  return {
    scale,
    x0: WIDTH / 2 - width / scale / 2,
    y0: HEIGHT - VISIBLE_UNITS,
    width,
    height,
  };
};

/** A point in the seat region (pixels, the seat's own frame) as a point on the rink. */
export const toRink = (frame: RinkFrame, point: Point): Point => ({
  x: frame.x0 + point.x / frame.scale,
  y: frame.y0 + point.y / frame.scale,
});

/** A rink point as a pixel in the seat region. */
export const toPixel = (frame: RinkFrame, point: Point): Point => ({
  x: (point.x - frame.x0) * frame.scale,
  y: (point.y - frame.y0) * frame.scale,
});

export const viewBoxOf = (frame: RinkFrame): string =>
  `${frame.x0} ${frame.y0} ${frame.width / frame.scale} ${frame.height / frame.scale}`;

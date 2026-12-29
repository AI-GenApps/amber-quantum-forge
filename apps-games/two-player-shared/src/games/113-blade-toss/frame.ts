import type { Point } from "@web-games/two-player-core";
import { HAND_MAX, HAND_MIN, LENGTH, WIDTH } from "@web-games/two-player-core/games/113-blade-toss";

/** Field units kept in view: the seat's own half plus a strip past the centre line. */
export const VISIBLE_UNITS = LENGTH / 2 + 8;

/**
 * The window of the field one seat sees, in its own frame (its end at the bottom): the field is
 * centred sideways and fills the region. `scale` is pixels per unit; `x0`, `y0` the field point at
 * the region's top-left corner.
 */
export interface FieldFrame {
  readonly scale: number;
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
  readonly height: number;
}

export const frameFor = (
  size: { readonly width: number; readonly height: number },
  online = false,
): FieldFrame => {
  const width = Math.max(size.width, 1);
  const height = Math.max(size.height, 1);
  if (online) {
    const promptHeight = width < 380 ? 62 : 44;
    const available = Math.max(1, height - promptHeight);
    const scale = Math.min(width / (WIDTH + 5), available / (LENGTH + 5));
    return {
      width,
      height,
      scale,
      x0: (WIDTH - width / scale) / 2,
      y0: LENGTH / 2 - (promptHeight + available / 2) / scale,
    };
  }
  const scale = Math.min(width / WIDTH, height / VISIBLE_UNITS);
  return { scale, x0: WIDTH / 2 - width / scale / 2, y0: LENGTH - height / scale, width, height };
};

/** A point of the seat region (pixels, the seat's own frame) as a field point. */
export const toField = (frame: FieldFrame, point: Point): Point => ({
  x: frame.x0 + point.x / frame.scale,
  y: frame.y0 + point.y / frame.scale,
});

/** A field point as a pixel of the seat region. */
export const toPixel = (frame: FieldFrame, point: Point): Point => ({
  x: (point.x - frame.x0) * frame.scale,
  y: (point.y - frame.y0) * frame.scale,
});

export const viewBoxOf = (frame: FieldFrame): string =>
  `${frame.x0} ${frame.y0} ${frame.width / frame.scale} ${frame.height / frame.scale}`;

/** Where along the hand line a finger puts the hand: 0 to 1 in the seat's frame. */
export const handFraction = (frame: FieldFrame, point: Point): number =>
  Math.min(1, Math.max(0, (toField(frame, point).x - HAND_MIN) / (HAND_MAX - HAND_MIN)));

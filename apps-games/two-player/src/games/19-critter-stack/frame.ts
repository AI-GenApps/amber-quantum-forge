import {
  FALL_Y,
  HULLS,
  type StackView,
  WORLD_WIDTH,
} from "@web-games/two-player-core/games/19-critter-stack";

/** The picture runs this far below the fall line, so a piece going over the edge is seen going. */
export const BOTTOM_Y = FALL_Y + 14;
/** Room kept above the hovering piece for the status row and the slide track. */
export const HEADROOM = 24;
/** The highest world y shown while the tower is low, and the size of each zoom-out step. */
export const BASE_TOP = 28;
export const TOP_STEP = 12;
/** Share of a seat's height kept for the DROP bar under the picture. */
export const BAR_FRACTION = 0.17;
/** The slide mapping: the finger's x across the whole region covers these world x values. */
export const SLIDE_MIN = 20;
export const SLIDE_MAX = 100;

/** The part of the world one seat sees. `scale` is pixels per world unit; (x0, y0) its top-left. */
export interface StackFrame {
  readonly scale: number;
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
  readonly height: number;
}

export const barHeight = (regionHeight: number): number =>
  Math.max(56, Math.round(regionHeight * BAR_FRACTION));

/** The top edge the camera needs for the tower and the hovering piece, in whole zoom steps. */
export const neededTop = (view: Pick<StackView, "top" | "hover">): number => {
  const hoverTop = view.hover
    ? view.hover.y - HULLS[view.hover.hull].reach
    : Number.POSITIVE_INFINITY;
  const wanted = Math.min(view.top, hoverTop) - HEADROOM;
  if (wanted >= BASE_TOP) return BASE_TOP;
  return BASE_TOP - TOP_STEP * Math.ceil((BASE_TOP - wanted) / TOP_STEP);
};

/** The picture area (the region minus the DROP bar) fitted to the world from `top` to the bottom. */
export const frameFor = (
  size: { readonly width: number; readonly height: number },
  top: number,
): StackFrame => {
  const width = Math.max(size.width, 1);
  const height = Math.max(size.height - barHeight(size.height), 1);
  const scale = Math.min(width / WORLD_WIDTH, height / (BOTTOM_Y - top));
  return {
    scale,
    x0: WORLD_WIDTH / 2 - width / scale / 2,
    y0: BOTTOM_Y - height / scale,
    width,
    height,
  };
};

export const viewBoxOf = (frame: StackFrame): string =>
  `${frame.x0} ${frame.y0} ${frame.width / frame.scale} ${frame.height / frame.scale}`;

/** A world point as a pixel in the seat region, for sparks and sounds. */
export const toPixel = (frame: StackFrame, x: number, y: number): { x: number; y: number } => ({
  x: (x - frame.x0) * frame.scale,
  y: (y - frame.y0) * frame.scale,
});

/** The fixed finger mapping: the region's width covers x 20 to 100. */
export const slideTarget = (pixelX: number, regionWidth: number): number => {
  const share = Math.min(1, Math.max(0, pixelX / Math.max(regionWidth, 1)));
  return SLIDE_MIN + share * (SLIDE_MAX - SLIDE_MIN);
};

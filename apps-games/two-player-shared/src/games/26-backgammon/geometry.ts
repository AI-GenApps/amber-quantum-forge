import type { Point, Seat, Size } from "@web-games/two-player-core";

/** Points on the board. */
export const POINT_COUNT = 24;

const SIDE = 4;
const TOP = 4;
const GAP = 4;
const STRIP = 46;
const EDGE = 16;
const OFF_W = 26;
const BAR_W = 52;
/** A press snaps to the nearest candidate within this many pixels. */
const SNAP = 28;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Where the board sits inside one seat region, in pixels of the seat's own upright frame. */
export interface BgLayout {
  readonly width: number;
  readonly height: number;
  readonly rowH: number;
  readonly colW: number;
  readonly boardLeft: number;
  readonly boardTop: number;
  readonly boardW: number;
  readonly boardH: number;
  readonly stripTop: number;
  readonly stripH: number;
  /** Radius of a checker. */
  readonly radius: number;
}

export const bgLayout = ({ width, height }: Size, online = false): BgLayout => {
  const room = height - EDGE - TOP - GAP - STRIP;
  const rowH = Math.max(16, Math.min(30, Math.floor(room / 12)));
  const available = online ? Math.min(width, rowH * 18) : width;
  const colW = Math.max(60, Math.floor((available - SIDE * 2 - OFF_W - BAR_W) / 2));
  const boardW = colW * 2 + BAR_W + OFF_W;
  const boardH = rowH * 12;
  const boardTop = online ? Math.floor((height - boardH - GAP - STRIP) / 2) : TOP;
  return {
    width,
    height,
    rowH,
    colW,
    boardLeft: Math.floor((width - boardW) / 2),
    boardTop,
    boardW,
    boardH,
    stripTop: boardTop + boardH + GAP,
    stripH: STRIP,
    radius: Math.min(12, rowH / 2 - 1.5),
  };
};

/**
 * Every seat reads the board as its own: its checkers walk from the high end of the left column up
 * to the top, cross, and come down the right column into the home board at the bottom right.
 * `rel` is the point's number counted in the seat's own direction (0 is its last point).
 */
export const relOf = (seat: Seat, index: number): number =>
  seat === "p1" ? index : POINT_COUNT - 1 - index;

/** The core index of a seat-relative point; the mapping is its own inverse. */
export const absOf = (...args: Parameters<typeof relOf>): ReturnType<typeof relOf> =>
  relOf(...args);

export type Side = "left" | "right";

/** Column and row (0 at the top) of a seat-relative point. */
export const cellOfRel = (rel: number): { side: Side; row: number } =>
  rel >= 12 ? { side: "left", row: rel - 12 } : { side: "right", row: 11 - rel };

const columnX = (layout: BgLayout, side: Side): number =>
  layout.boardLeft + (side === "left" ? 0 : layout.colW + BAR_W);

/** The row of a point (a wedge's bounding box), seen from `seat`. */
export const pointBox = (layout: BgLayout, seat: Seat, index: number): Box => {
  const { side, row } = cellOfRel(relOf(seat, index));
  return {
    x: columnX(layout, side),
    y: layout.boardTop + row * layout.rowH,
    w: layout.colW,
    h: layout.rowH,
  };
};

export const barBox = (layout: BgLayout): Box => ({
  x: layout.boardLeft + layout.colW,
  y: layout.boardTop,
  w: BAR_W,
  h: layout.boardH,
});

export const offBox = (layout: BgLayout): Box => ({
  x: layout.boardLeft + layout.colW * 2 + BAR_W,
  y: layout.boardTop,
  w: OFF_W,
  h: layout.boardH,
});

/** The half of a tall box nearest the player (own) or farthest (rival). */
export const half = (box: Box, own: boolean): Box => ({
  x: box.x,
  y: own ? box.y + box.h / 2 : box.y,
  w: box.w,
  h: box.h / 2,
});

/** What a press can land on: a point (core index), the bar, or the off tray. */
export type Spot = number | "bar" | "off";

export const spotBox = (layout: BgLayout, seat: Seat, spot: Spot): Box =>
  spot === "bar"
    ? half(barBox(layout), true)
    : spot === "off"
      ? half(offBox(layout), true)
      : pointBox(layout, seat, spot);

export const centreOf = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

const gapTo = (box: Box, p: Point): number => {
  const dx = Math.max(box.x - p.x, 0, p.x - (box.x + box.w));
  const dy = Math.max(box.y - p.y, 0, p.y - (box.y + box.h));
  return Math.hypot(dx, dy);
};

/** The candidate nearest to a press, if one lies within `SNAP`; ties go to the closer centre. */
export const nearestSpot = (
  layout: BgLayout,
  seat: Seat,
  point: Point,
  candidates: readonly Spot[],
): Spot | null => {
  let best: Spot | null = null;
  let bestGap = Number.POSITIVE_INFINITY;
  let bestCentre = Number.POSITIVE_INFINITY;
  for (const spot of candidates) {
    const box = spotBox(layout, seat, spot);
    const gap = gapTo(box, point);
    if (gap > SNAP) continue;
    const c = centreOf(box);
    const centre = Math.hypot(c.x - point.x, c.y - point.y);
    if (gap < bestGap || (gap === bestGap && centre < bestCentre)) {
      best = spot;
      bestGap = gap;
      bestCentre = centre;
    }
  }
  return best;
};

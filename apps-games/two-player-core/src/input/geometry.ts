import type { Seat } from "../match/seats";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Rect extends Point, Size {}

/** The same spot seen from the opposite side of a region: rotated 180 degrees. */
export const mirrorPoint = (point: Point, size: Size): Point => ({
  x: size.width - point.x,
  y: size.height - point.y,
});

/** A direction seen from the opposite side: both components flip. */
export const mirrorVector = (vector: Point): Point => ({ x: -vector.x, y: -vector.y });

/**
 * Turns a point in screen space of a seat's region into the seat's own frame, where the seat
 * always plays "up" the screen. Seat 1 is already upright; seat 2's region is rotated 180 degrees.
 */
export const toSeatPoint = (seat: Seat, point: Point, size: Size): Point =>
  seat === "p1" ? point : mirrorPoint(point, size);

/** The inverse of `toSeatPoint`. A half turn undoes itself, so it is the same mapping. */
export const fromSeatPoint = (seat: Seat, point: Point, size: Size): Point =>
  toSeatPoint(seat, point, size);

/** Same as `toSeatPoint` for a direction (a drag, a velocity), which has no origin. */
export const toSeatVector = (seat: Seat, vector: Point): Point =>
  seat === "p1" ? vector : mirrorVector(vector);

export interface SplitZones {
  /** Seat 2's region, the top of the screen, drawn rotated 180 degrees. */
  readonly p2: Rect;
  /** The centre strip between the seats. */
  readonly strip: Rect;
  /** Seat 1's region, the bottom of the screen. */
  readonly p1: Rect;
}

/**
 * Splits a portrait play area into the two seat regions and the centre strip. The seats get the
 * same height so neither player has an advantage; an odd pixel goes to the strip.
 */
export const splitZones = (size: Size, stripHeight: number): SplitZones => {
  if (!(stripHeight >= 0) || stripHeight >= size.height) {
    throw new Error(`splitZones: strip height ${stripHeight} does not fit in ${size.height}`);
  }
  const seatHeight = Math.floor((size.height - stripHeight) / 2);
  const stripTop = seatHeight;
  const stripFull = size.height - seatHeight * 2;
  return {
    p2: { x: 0, y: 0, width: size.width, height: seatHeight },
    strip: { x: 0, y: stripTop, width: size.width, height: stripFull },
    p1: { x: 0, y: stripTop + stripFull, width: size.width, height: seatHeight },
  };
};

export const contains = (rect: Rect, point: Point): boolean =>
  point.x >= rect.x &&
  point.y >= rect.y &&
  point.x < rect.x + rect.width &&
  point.y < rect.y + rect.height;

/** Which seat region a screen point falls in, or null for the centre strip and outside. */
export const seatAt = (zones: SplitZones, point: Point): Seat | null => {
  if (contains(zones.p1, point)) return "p1";
  if (contains(zones.p2, point)) return "p2";
  return null;
};

/** A screen point inside `seat`'s region, expressed in that seat's own upright frame. */
export const screenToSeat = (seat: Seat, zones: SplitZones, point: Point): Point => {
  const zone = zones[seat];
  return toSeatPoint(seat, { x: point.x - zone.x, y: point.y - zone.y }, zone);
};

/** A point in `seat`'s own frame, expressed in screen space. */
export const seatToScreen = (seat: Seat, zones: SplitZones, point: Point): Point => {
  const zone = zones[seat];
  const local = fromSeatPoint(seat, point, zone);
  return { x: local.x + zone.x, y: local.y + zone.y };
};

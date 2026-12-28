import type { Point, Seat, Size } from "@web-games/two-player-core";
import { BALL_R, TABLE_H, TABLE_W } from "@web-games/two-player-core/games/36-pool-8";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };
export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** The wood rail around the cloth, in table units. */
export const RAIL = 7;
/** A press this close (pixels) to the cue ball grabs it: a 44 pt target. */
export const GRAB_PX = 32;

/** The room kept on each side of the table, in pixels, for the ball tray and the status line. */
export const SIDE_ROOM = 72;

/** The picture of the table for one seat: the 100 by 190 cloth and its rail in the middle of the region. */
export interface TableFrame {
  /** Pixels per table unit. */
  readonly scale: number;
  /** The visible area in table units. */
  readonly left: number;
  readonly top: number;
  readonly wide: number;
  readonly high: number;
  readonly viewBox: string;
}

export const frameFor = ({ width, height }: Size): TableFrame => {
  const scale = Math.max(
    0.5,
    Math.min((width - SIDE_ROOM * 2) / (TABLE_W + RAIL * 2), height / (TABLE_H + RAIL * 2)),
  );
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - TABLE_W) / 2;
  const top = -(high - TABLE_H) / 2;
  return { scale, left, top, wide, high, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A table point as pixels in the seat's region. */
export const toPixel = (frame: TableFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** Pixels in the seat's region as a table point. */
export const toTable = (frame: TableFrame, at: Point): Point => ({
  x: at.x / frame.scale + frame.left,
  y: at.y / frame.scale + frame.top,
});

/** Keeps a spot for the cue ball on the cloth. */
export const onCloth = (at: Point): Point => ({
  x: Math.min(TABLE_W - BALL_R, Math.max(BALL_R, at.x)),
  y: Math.min(TABLE_H - BALL_R, Math.max(BALL_R, at.y)),
});

const _round1 = (n: number): string => (Math.round(n * 10) / 10).toFixed(1);

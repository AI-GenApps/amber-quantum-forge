import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  BOTTOM_Y,
  LEFT_X,
  MID_X,
  RADIUS,
  STRAIGHT,
  TOP_Y,
  TRACK_H,
  TRACK_W,
} from "@web-games/two-player-core/games/39-circuit-cars";
import { text } from "./messages";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };
export const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Pixels of finger drag that mean full throttle, as the rules say. */
export const STICK_RADIUS = 36;

/** What is shown of the 100 by 190 world: the circuit and a little grass around it. */
const WINDOW = { wide: 80, high: 146 } as const;
/** The middle of the circuit, which is also the point the top seat's copy turns about. */
export const CENTRE = { x: TRACK_W / 2, y: TRACK_H / 2 } as const;

export interface TrackFrame {
  /** Pixels per world unit. */
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  readonly wide: number;
  readonly high: number;
  readonly viewBox: string;
}

export const frameFor = ({ width, height }: Size): TrackFrame => {
  const scale = Math.max(0.5, Math.min(width / WINDOW.wide, height / WINDOW.high));
  const wide = width / scale;
  const high = height / scale;
  const left = CENTRE.x - wide / 2;
  const top = CENTRE.y - high / 2;
  return { scale, left, top, wide, high, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A world point as pixels in the seat's region. */
export const toPixel = (frame: TrackFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** The barrier is drawn this far from the centreline (the wall itself is at 8). */
export const BARRIER_AT = 9.6;

/**
 * Points round the stadium that lies `lateral` units outside the centreline (negative is inside),
 * about `gap` units apart: up the left straight, over the top curve, down the right straight,
 * round the bottom curve.
 */
export const stadiumPoints = (lateral: number, gap: number): readonly Point[] => {
  const r = RADIUS + lateral;
  const arc = Math.PI * r;
  const length = 2 * STRAIGHT + 2 * arc;
  const count = Math.max(8, Math.round(length / gap));
  return Array.from({ length: count }, (_, i) => {
    let d = (i * length) / count;
    if (d < STRAIGHT) return { x: MID_X - r, y: BOTTOM_Y - d };
    d -= STRAIGHT;
    if (d < arc) {
      const a = Math.PI + d / r;
      return { x: MID_X + r * Math.cos(a), y: TOP_Y + r * Math.sin(a) };
    }
    d -= arc;
    if (d < STRAIGHT) return { x: MID_X + r, y: TOP_Y + d };
    d -= STRAIGHT;
    const a = d / r;
    return { x: MID_X + r * Math.cos(a), y: BOTTOM_Y + r * Math.sin(a) };
  });
};

/** The outline of the stadium `lateral` units outside the centreline, as an SVG path. */
export const stadiumPath = (lateral: number): string => {
  const r = RADIUS + lateral;
  const l = MID_X - r;
  const rt = MID_X + r;
  return `M ${l} ${TOP_Y} A ${r} ${r} 0 0 1 ${rt} ${TOP_Y} L ${rt} ${BOTTOM_Y} A ${r} ${r} 0 0 1 ${l} ${BOTTOM_Y} Z`;
};

export const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** The start line is across the left straight at this y, as wide as the track. */
export const START_LINE = { x: LEFT_X, y: 100, half: 8 } as const;

/** The place tag: first or second. */
export const placeWord = (place: 1 | 2): string => (place === 1 ? text.first : text.second);

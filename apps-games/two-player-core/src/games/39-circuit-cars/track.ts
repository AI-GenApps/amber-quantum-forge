import {
  BOTTOM_Y,
  LAP,
  LEFT_X,
  MID_X,
  RADIUS,
  RIGHT_X,
  START_Y,
  STRAIGHT,
  TOP_Y,
  TRACK_H,
  TRACK_W,
} from "./constants";
import type { Vec } from "./types";

const ARC = Math.PI * RADIUS;
/** s at the top of the left straight, the end of the top arc, the end of the right straight, the end of the bottom arc. */
export const S_TOP = START_Y - TOP_Y;
export const S_RIGHT = S_TOP + ARC;
export const S_BOTTOM = S_RIGHT + STRAIGHT;
export const S_LEFT = S_BOTTOM + ARC;

export interface TrackFrame {
  /** Arc length along the centreline from the start line, 0 to `LAP`. */
  readonly s: number;
  /** Signed distance from the centreline: positive toward the outside barrier. */
  readonly lateral: number;
  /** Unit normal pointing to the outside. */
  readonly nx: number;
  readonly ny: number;
}

const wrapS = (s: number): number => ((s % LAP) + LAP) % LAP;

/** Where a point lies on the track: arc length, lateral offset and the outward normal. */
export const frameAt = (x: number, y: number): TrackFrame => {
  if (y < TOP_Y) {
    const dx = x - MID_X;
    const dy = y - TOP_Y;
    const d = Math.hypot(dx, dy) || 1e-9;
    const u = Math.atan2(-dy, -dx);
    return { s: S_TOP + RADIUS * u, lateral: d - RADIUS, nx: dx / d, ny: dy / d };
  }
  if (y > BOTTOM_Y) {
    const dx = x - MID_X;
    const dy = y - BOTTOM_Y;
    const d = Math.hypot(dx, dy) || 1e-9;
    const v = Math.atan2(dy, dx);
    return { s: S_BOTTOM + RADIUS * v, lateral: d - RADIUS, nx: dx / d, ny: dy / d };
  }
  if (x < MID_X) {
    const s = y <= START_Y ? START_Y - y : S_LEFT + (BOTTOM_Y - y);
    return { s: wrapS(s), lateral: LEFT_X - x, nx: -1, ny: 0 };
  }
  return { s: S_RIGHT + (y - TOP_Y), lateral: x - RIGHT_X, nx: 1, ny: 0 };
};

/** The point on the track at arc length s and a lateral offset (positive outward), and the heading of travel. */
export const pointAt = (s: number, lateral = 0): Vec & { readonly heading: number } => {
  const a = wrapS(s);
  if (a < S_TOP) return { x: LEFT_X - lateral, y: START_Y - a, heading: -Math.PI / 2 };
  if (a < S_RIGHT) {
    const u = (a - S_TOP) / RADIUS;
    const r = RADIUS + lateral;
    return {
      x: MID_X - r * Math.cos(u),
      y: TOP_Y - r * Math.sin(u),
      heading: -Math.PI / 2 + u,
    };
  }
  if (a < S_BOTTOM) return { x: RIGHT_X + lateral, y: TOP_Y + (a - S_RIGHT), heading: Math.PI / 2 };
  if (a < S_LEFT) {
    const v = (a - S_BOTTOM) / RADIUS;
    const r = RADIUS + lateral;
    return {
      x: MID_X + r * Math.cos(v),
      y: BOTTOM_Y + r * Math.sin(v),
      heading: Math.PI / 2 + v,
    };
  }
  return { x: LEFT_X - lateral, y: BOTTOM_Y - (a - S_LEFT), heading: -Math.PI / 2 };
};

/** The shortest signed arc from one s to another around the lap, in (-LAP/2, LAP/2]. */
export const arcBetween = (from: number, to: number): number => {
  const d = wrapS(to - from);
  return d > LAP / 2 ? d - LAP : d;
};

/** The same spot seen from the opposite seat: the track is half-turn symmetric. */
export const turnPoint = (p: Vec): Vec => ({ x: TRACK_W - p.x, y: TRACK_H - p.y });

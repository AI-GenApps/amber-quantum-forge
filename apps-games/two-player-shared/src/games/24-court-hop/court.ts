import type { Seat, Size } from "@web-games/two-player-core";
import {
  COURT_LENGTH,
  RACKET_REST,
  RECOVER_STEPS,
} from "@web-games/two-player-core/games/24-court-hop";

export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;

/** World units from the ground up that every seat sees; the ball never climbs above half of it. */
const MIN_RISE = 62;

export interface CourtFrame {
  /** Pixels per world unit. */
  readonly scale: number;
  /** Visible width and height in world units (the court is centred in the width). */
  readonly wide: number;
  readonly high: number;
  /** Where the ground sits in the drawing, in world units from the top. */
  readonly ground: number;
  readonly viewBox: string;
}

/**
 * One seat's picture of the whole court: 160 units long across the region, the ground a little
 * below the middle so the sky has room for the lobs and the hint has room below the grass.
 */
export const frameFor = ({ width, height }: Size): CourtFrame => {
  const scale = Math.max(0.5, Math.min(width / COURT_LENGTH, height / (MIN_RISE + 22)));
  const wide = width / scale;
  const high = height / scale;
  const ground = Math.max(high * 0.66, Math.min(high - 8, MIN_RISE));
  return {
    scale,
    wide,
    high,
    ground,
    viewBox: `${-(wide - COURT_LENGTH) / 2} 0 ${wide} ${high}`,
  };
};

/** A court x in the seat's own picture: each seat reads itself at the left end, the net in the middle. */
export const seatX = (seat: Seat, x: number): number => (seat === "p1" ? x : COURT_LENGTH - x);

/** A court height as a drawing y. */
export const seatY = (frame: CourtFrame, y: number): number => frame.ground - y;

/** How far a landing recovery has come: 0 just landed, 1 ready again (also 1 in the air or at rest). */
export const recoveryShare = (recover: number): number =>
  recover <= 0 ? 1 : 1 - Math.min(recover, RECOVER_STEPS) / RECOVER_STEPS;

/** Height of a hopper's feet above the ground: the racket head rises with the jump. */
export const liftOf = (racket: number): number => Math.max(0, racket - RACKET_REST);

/** Whole rally points to a pip row: filled for the points made, open for those to come. */
export const pipsOf = (points: number, target: number): readonly boolean[] =>
  Array.from({ length: target }, (_, index) => index < points);

/** The length of the motion streak behind the ball, in world units, from its speed. */
export const streakOf = (vx: number, vy: number): { x: number; y: number } => {
  const speed = Math.hypot(vx, vy);
  if (speed < 60) return { x: 0, y: 0 };
  const length = Math.min(9, speed / 18);
  return { x: (vx / speed) * length, y: (vy / speed) * length };
};

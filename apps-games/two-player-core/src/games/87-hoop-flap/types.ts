import type { PerSeat, Seat } from "../../match/seats";

/** The court of one seat, in points, drawn upright in the seat's own frame. */
export const COURT_W = 360;
export const COURT_H = 400;
export const BALL_RADIUS = 14;
/** Sideways drift of the ball, points a second. */
export const DRIFT_SPEED = 90;
export const GRAVITY = 800;
/** A flap sets the vertical speed to this (negative is up; y grows downward). */
export const FLAP_SPEED = -300;
export const MAX_FALL = 520;
/** The floor is soft: the ball keeps this share of its speed and cannot be lost. */
export const FLOOR_BOUNCE = 0.6;
/** Bounces slower than this settle on the floor. */
export const SETTLE_SPEED = 40;
/** The ring is a horizontal ellipse 72 pt wide. */
export const RING_HALF_WIDTH = 36;
/** Ring spots: x between 15% and 85% of the width, y between 20% and 55% of the height. */
export const SPOT_X = [0.15 * COURT_W, 0.85 * COURT_W] as const;
export const SPOT_Y = [0.2 * COURT_H, 0.55 * COURT_H] as const;
export const MIN_SPOT_DISTANCE = 120;
/** Steps before the ring shows at its next spot (0.4 s). */
export const RESPAWN_STEPS = 24;
/** From this many baskets on the ring sways sideways. */
export const SWAY_FROM = 3;
export const SWAY_AMPLITUDE = 30;
/** 0.5 Hz, in radians a second. */
export const SWAY_RATE = Math.PI;
/** First seat to this many baskets wins. */
export const BASKETS_TO_WIN = 10;
/** A 150 s guard ends a stalled match. */
export const ROUND_CAP = 9000;
export const STEPS_PER_SECOND = 60;
/** Spots drawn up front: one more than the baskets needed. */
export const SPOT_COUNT = BASKETS_TO_WIN + 2;

export interface FlapAction {
  readonly type: "flap";
}

export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface Court {
  readonly ball: Ball;
  readonly baskets: number;
  /** Steps until the ring shows at its next spot; 0 while it is up. */
  readonly respawn: number;
  /** Steps since the ring last appeared; drives the sway. */
  readonly age: number;
  /** How far off the ring centre the last basket crossed; breaks a same-step tie. */
  readonly lastOffset: number;
}

export interface HoopState {
  readonly tick: number;
  /** The ring sequence, the same for both seats. */
  readonly spots: readonly Spot[];
  readonly courts: PerSeat<Court>;
  readonly winner: Seat | "draw" | null;
}

export interface RingView {
  /** Whether the ring is up (false for 0.4 s after a basket). */
  readonly active: boolean;
  readonly x: number;
  readonly y: number;
  /** The unswayed spot and the steps since it appeared, so a bot can predict the sway. */
  readonly baseX: number;
  readonly age: number;
  readonly swaying: boolean;
}

/** What one seat sees: its own ball and ring, and the baskets of both seats (public). */
export interface HoopView {
  readonly you: Seat;
  readonly tick: number;
  readonly ball: Ball;
  readonly ring: RingView;
  readonly baskets: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}

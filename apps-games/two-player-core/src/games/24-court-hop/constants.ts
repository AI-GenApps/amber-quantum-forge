import type { PerSeat } from "../../match/seats";

/**
 * The court in world units: x runs along the court (seat 1 at the left end, seat 2 at the right),
 * y grows upwards from the ground. Time is counted in fixed steps of 1/60 s.
 */
export const COURT_LENGTH = 160;
export const NET_X = 80;
export const NET_HEIGHT = 18;
export const BALL_RADIUS = 2.5;
/** A ball crossing the net line lower than this (net top plus the ball's radius) drops dead. */
export const NET_CLEAR = NET_HEIGHT + BALL_RADIUS;
export const PLAYER_X: PerSeat<number> = { p1: 18, p2: 142 };

export const DT = 1 / 60;
export const GRAVITY = 70;
export const RESTITUTION = 0.8;
/** A bounce slower than this (units per second) settles into a roll. */
export const REST_SPEED = 4;

/** Racket slab: the ball centre must be inside it, 7 units either side of the player, 9 up and down. */
export const SLAB_HALF_W = 7;
export const SLAB_HALF_H = 9;
export const RACKET_REST = 10;
export const RACKET_RISE = 34;
/** 0.7 s in the air, then 0.15 s of landing recovery, then 0.25 s before the same racket hits again. */
export const JUMP_STEPS = 42;
export const RECOVER_STEPS = 9;
export const HIT_COOLDOWN = 15;

/** Contact offset up to this is a centre hit: 140 units per second at 6 degrees. */
export const CENTRE_BAND = 0.35;
export const CENTRE_SPEED = 140;
export const CENTRE_ANGLE = 6;
/** At offset 1 the ball is a slow lob: 85 units per second at 38 degrees. */
export const EDGE_SPEED = 85;
export const EDGE_ANGLE = 38;
/** Every hit past the 8th in one rally adds 4% speed. */
export const RAMP_AFTER = 8;
export const RAMP_STEP = 0.04;

export const SERVE_PAUSE = 72;
export const SERVE_SPEED = 90;
export const SERVE_ANGLE = 35;
export const SERVE_HEIGHT = 22;
export const SERVE_OFFSET = 4;

export const TARGET_POINTS = 5;
/** 150 s: a stalled match ends and the leader wins. */
export const GUARD_STEPS = 9000;

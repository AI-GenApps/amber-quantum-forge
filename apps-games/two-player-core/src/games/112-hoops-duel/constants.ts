/** Court, player and ball numbers for game 112. World units; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const COURT_W = 100;
export const COURT_L = 190;
/** The centre line; seat 1's half is y above it (95 to 190), seat 2's below (0 to 95). */
export const MID_Y = 95;

/** Seat 1 shoots at the top hoop, seat 2 at the bottom one. */
export const HOOP_TOP = { x: 50, y: 14 } as const;
export const HOOP_BOTTOM = { x: 50, y: 176 } as const;
export const RING_R = 5;
export const RING_Z = 22;
/** A ball whose centre passes down through the ring within this distance of its centre scores. */
export const SCORE_R = 3.2;
/** A pass within this distance but outside the score radius hits the rim. */
export const RIM_R = 7;
export const BOARD_HALF = 12;
export const BOARD_Z = 14;
export const BOARD_BOUNCE = 0.6;
/** The backboard stands this far behind the hoop centre, toward the end line. */
export const BOARD_GAP = 6;

export const PLAYER_R = 8;
export const PLAYER_SPEED = 50;
export const CARRY_SPEED = 42;
export const ACCEL = 250;

export const GRAVITY = 60;
export const Z_BOUNCE = 0.7;
/** A bounce slower than this (units per second in z) is a rest. */
export const Z_REST = 8;
export const GROUND_DECEL = 20;
export const CARRY_Z = 6;
export const PICKUP_Z = 10;
export const PICKUP_R = 11;
/** Steps after its own shot before a seat may pick the ball up again (0.4 s). */
export const PICKUP_LOCK = 24;
export const SHOT_Z = 12;
/** The shot lands this far below the ring height in z at the end of its flight, so it crosses it. */
export const SHOT_UNDER = 0.1;

export const SHOT_CLOCK = 6 * STEPS_PER_SECOND;
export const SPREAD_BASE = 1.5;
export const SPREAD_PER_UNIT = 0.06;
export const SPREAD_PER_SPEED = 0.08;
export const FORCED_SPREAD = 2;

export const TARGET_BASKETS = 5;
export const PAUSE_TICKS = 72;
/** 150 s: the leader wins a stalled match, equal baskets draw it. */
export const GUARD_TICKS = 150 * STEPS_PER_SECOND;

export const START = {
  p1: { x: 50, y: 140 },
  p2: { x: 50, y: 50 },
} as const;

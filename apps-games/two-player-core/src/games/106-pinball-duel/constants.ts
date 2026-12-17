/**
 * Pinball Duel in world units, y growing downwards. The table is 100 wide and 190 high and turns
 * into itself under a half turn, so seat 1 plays the bottom end and seat 2 the top end, and every
 * view is handed to a seat in its own frame (own end at the bottom).
 */
export const TABLE_WIDTH = 100;
export const TABLE_HEIGHT = 190;
export const CENTER_X = TABLE_WIDTH / 2;
export const CENTER_Y = TABLE_HEIGHT / 2;

export const DT = 1 / 60;
export const SUBSTEPS = 4;

export const BALL_RADIUS = 3;
export const BALL_MAX_SPEED = 170;
export const BALL_MIN_SPEED = 28;
export const WALL_RESTITUTION = 0.85;
export const POST_RESTITUTION = 1.1;
export const FLIPPER_RESTITUTION = 0.7;

/** The three round posts (half-turn symmetric): centre, then one on each side of it. */
export const POSTS: readonly { readonly x: number; readonly y: number; readonly r: number }[] = [
  { x: 50, y: 95, r: 5 },
  { x: 28, y: 65, r: 4 },
  { x: 72, y: 125, r: 4 },
];
/** Steps a post's ring light stays on after a hit. */
export const POST_LIGHT_TICKS = 18;

/** A flipper: a tapered segment, pivoting 20 units from its end, resting 25 degrees below level. */
export const FLIPPER_LENGTH = 18;
export const FLIPPER_PIVOT_Y = TABLE_HEIGHT - 20;
export const FLIPPER_REST_ANGLE = (25 * Math.PI) / 180;
export const FLIPPER_SWING = (50 * Math.PI) / 180;
export const FLIPPER_HALF_BASE = 2.5;
export const FLIPPER_HALF_TIP = 1.5;
/** The gap between the two resting tips, centred on the table. */
export const DRAIN_GAP = 22;
export const FLIPPER_TIP_X = CENTER_X - DRAIN_GAP / 2;
export const FLIPPER_PIVOT_X = FLIPPER_TIP_X - FLIPPER_LENGTH * Math.cos(FLIPPER_REST_ANGLE);
/** Lift per step: up in 0.08 s, down in 0.12 s. */
export const RAISE_STEP = DT / 0.08;
export const LOWER_STEP = DT / 0.12;
/** A held flipper drops after 0.5 s and stays down until the finger lifts. */
export const HOLD_LIMIT_TICKS = 30;

/** A ball past this row (own end, seat 1) has drained: the line between the resting tips. */
export const DRAIN_Y = FLIPPER_PIVOT_Y + FLIPPER_LENGTH * Math.sin(FLIPPER_REST_ANGLE);

export const TARGET_POINTS = 5;
/** 1.2 s pause before each serve. */
export const SERVE_PAUSE_TICKS = 72;
export const SERVE_SPEED = 40;
/** The sideways share of a serve, at most this many units a second. */
export const SERVE_SIDE_SPEED = 14;
/** Where the served ball waits, this far from the centre spot toward the seat it will go to. */
export const SERVE_OFFSET = 16;
/** The 180 s guard. */
export const GUARD_TICKS = 180 * 60;

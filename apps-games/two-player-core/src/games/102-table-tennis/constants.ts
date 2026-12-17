/**
 * The table in world units, y growing downwards. Seat 1 plays the bottom half (y 80 to 160) and
 * defends the end line y = 160; seat 2 plays the top half and defends y = 0. A step is 1/60 s.
 */
export const TABLE_WIDTH = 100;
export const TABLE_LENGTH = 160;
export const NET_Y = 80;
/** Floor beyond each end line where a racket may step. */
export const BACK_ZONE = 12;
export const RACKET_RADIUS = 9;
export const BALL_RADIUS = 2.5;
/** Racket top speed in units per second, the same for people and bots. */
export const RACKET_SPEED = 170;
/** A racket moving into the ball adds this share of its speed along the contact normal. */
export const HIT_BOOST = 0.6;
export const MIN_BALL_SPEED = 70;
export const MAX_BALL_SPEED = 130;
/** Spin gained per unit of racket speed along the contact tangent, and its limit. */
export const SPIN_GAIN = 0.02;
export const SPIN_MAX = 1;
/** Degrees per second the heading turns at spin 1; spin keeps this share each second. */
export const SPIN_TURN_DEGREES = 55;
export const SPIN_KEEP_PER_SECOND = 0.8;
/** After this many hits in a rally the ball gains 5 per cent a hit (up to the cap). */
export const RALLY_HITS = 12;
export const RALLY_BOOST = 1.05;
/** A ball that has not crossed the net 3 s after a hit is stuck. */
export const STUCK_STEPS = 3 * 60;
export const PAUSE_STEPS = 60;
export const SERVE_SPEED = 70;
export const SERVE_ANGLE_DEGREES = 15;
export const TARGET_POINTS = 7;
/** A match still going after 150 s is decided on points. */
export const GUARD_STEPS = 150 * 60;
/** Where a racket rests at the start, in its own frame. */
export const HOME_X = TABLE_WIDTH / 2;
export const HOME_Y = 135;

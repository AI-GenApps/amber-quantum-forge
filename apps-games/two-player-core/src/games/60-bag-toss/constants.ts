/**
 * Bag Toss numbers. The board is shared and drawn in the world frame of seat 1: x grows to the
 * right, y grows downwards, the board centre (the hole) is the origin. Seat 1 throws up the board
 * (towards negative y), seat 2 down it. Distances are board units, times are fixed steps.
 */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;
export const BOARD_HALF_WIDTH = 18;
export const BOARD_HALF_LENGTH = 33;
export const HOLE_RADIUS = 4.6;
export const BAG_RADIUS = 3;
/** Distance from a seat's foul line to the near end of the board, and to the far end. */
export const NEAR_END = 34;
export const FAR_END = 100;
/** The foul line sits this far from the board centre. */
export const LINE_Y = BOARD_HALF_LENGTH + NEAR_END;
/** Swipe to landing: distance = NEAR_END + SPAN * clamp(speed / FULL_SPEED). */
export const DISTANCE_SPAN = 70;
export const FULL_SPEED = 1500;
export const DRIFT = 0.55;
export const MIN_SWIPE = 24;
export const MIN_SPEED = 250;
/** Slide speed at full swipe speed, and how fast a bag slows down (units per second, per second squared). */
export const SLIDE_SPEED = 9;
export const DECELERATION = 12;
/** A bag over the hole at this speed or slower drops in. */
export const HOLE_MAX_SPEED = 14;
export const BAG_RESTITUTION = 0.3;
export const BAG_FRICTION = 0.9;
export const BAGS_PER_SEAT = 4;
export const HOLE_POINTS = 3;
export const BOARD_POINTS = 1;
export const WIN_TOTAL = 11;
/** Regular rounds; a tie then plays one tie-break round (round 7). */
export const MAX_ROUNDS = 6;
/** A throw must start within 8 s. */
export const AIM_TICKS = 8 * STEPS_PER_SECOND;
/** Flight and slide 1.0 s, result beat 0.4 s: a bag's turn lasts at least this long. */
export const SLIDE_TICKS = Math.round(1.4 * STEPS_PER_SECOND);
/** The tally of a round stays on screen this long. */
export const TALLY_TICKS = 90;

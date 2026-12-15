/** Cup Toss numbers. Distances are table units (the table is 100 wide, 160 deep), times are fixed steps. */
export const STEPS_PER_SECOND = 60;
export const TABLE_WIDTH = 100;
export const TABLE_DEPTH = 160;
/** Where the thrower stands; y grows downwards in the seat's own frame. */
export const THROWER_Y = 160;
export const CUP_MOUTH = 5.2;
export const BALL_RADIUS = 1.8;
/** A landing this close to the nearest cup centre drops in. */
export const CUP_IN = 4.0;
/** Between `CUP_IN` and this the ball hits the rim and deflects. */
export const CUP_RIM = 6.6;
/** How far a rim hit pushes the ball away from the cup centre. */
export const RIM_PUSH = 6;
/** A ball that lands on the table elsewhere hops this far forward before it is out. */
export const TABLE_HOP = 12;
export const CUPS_PER_SEAT = 6;
export const BALLS_PER_TURN = 2;
/** Swipe to landing: distance = MIN + SPAN * clamp(speed / FULL_SPEED), sideways = ratio * DRIFT * distance. */
export const MIN_DISTANCE = 30;
export const DISTANCE_SPAN = 105;
export const FULL_SPEED = 1400;
export const DRIFT = 0.6;
/** A swipe shorter than this (points) or slower than `MIN_SPEED` (points a second) is cancelled. */
export const MIN_SWIPE = 24;
export const MIN_SPEED = 250;
/** A throw must start within 8 s; after that the ball is lost. */
export const AIM_TICKS = 8 * STEPS_PER_SECOND;
/** The beat after a throw: 1.2 s of flight and result. */
export const FLIGHT_TICKS = Math.round(1.2 * STEPS_PER_SECOND);
/** After this many pairs of turns with no winner, fewer cups left wins. */
export const MAX_PAIRS = 16;
/** A tie (both clear in one pair) plays up to this many one-cup pairs. */
export const SUDDEN_PAIRS = 3;
/** Where the single cup stands in a one-cup rack (centre of the far end). */
export const LAST_CUP = { x: 50, y: 40 } as const;

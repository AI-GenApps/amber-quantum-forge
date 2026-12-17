/** Ten Pin Bowling tuning. Lengths are lane units, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;

/** The lane in the seat frame: the foul line is y = 0, the pins stand at the far end. */
export const LANE_WIDTH = 42;
export const LANE_LENGTH = 180;
export const GUTTER_WIDTH = 6;
/** Half of the 30 unit playing width: a ball centre beyond this is in the gutter. */
export const PLAY_HALF = 15;
/** Where a ball in the gutter rolls (the middle of the gutter). */
export const GUTTER_CENTRE = PLAY_HALF + GUTTER_WIDTH / 2;
export const HEAD_PIN_Y = 150;
export const PIN_SPACING = 6.2;
/** Distance between rows of the triangle: the pins of a row sit in the gaps of the row before. */
export const ROW_STEP = PIN_SPACING * Math.sqrt(3) * 0.5;
export const PIN_ROWS = 4;
export const PIN_COUNT = 10;
export const PIN_RADIUS = 2.6;
export const PIN_MASS = 1;
export const PIN_RESTITUTION = 0.2;
export const PIN_DAMPING = 10;
/** A pin slower than this (units per second) is at rest. */
export const REST_SPEED = 1.5;
export const BALL_RADIUS = 4.2;
export const BALL_RESTITUTION = 0.6;
/** The ball is heavy: five pins' worth, so it carries through the rack and slows only a little. */
export const BALL_MASS = 5;
/** The ball follows its path to here; from here on it is a free body that the pins push back on. */
export const BALL_FREE_Y = HEAD_PIN_Y - 12;
/** Beyond this y the ball has left the pin deck. */
export const BALL_END_Y = 176;
/** The deck behind the pins is walled in: the back wall and the side boards. */
export const BACK_WALL_Y = 182;
export const SIDE_WALL_X = LANE_WIDTH / 2;

/** A pin is down once moved more than this from its slot, or touched faster than the touch speed. */
export const DOWN_DISTANCE = 3;
export const TOUCH_SPEED = 25;

/** The swipe: heading limit, hook bend at the deck, speed range and the minimum swipe. */
export const HEADING_LIMIT_DEG = 12;
export const HOOK_SHIFT = 6;
export const SPEED_MIN = 60;
export const SPEED_SPAN = 90;
export const SWIPE_SPEED_FULL = 1600;
export const MIN_SWIPE_LENGTH = 30;
export const MIN_SWIPE_SPEED = 250;

/** Scoring and match shape. */
export const FRAMES = 4;
export const ROLL_OFF_ATTEMPTS = 3;

/** Timing: 8 s to roll, 4 s at most for the pins to settle, a short wait, and the 0.6 s result beat. */
export const AIM_STEPS = 8 * STEPS_PER_SECOND;
export const SETTLE_MAX_STEPS = 4 * STEPS_PER_SECOND;
export const SETTLE_MIN_STEPS = 24;
export const BEAT_STEPS = Math.round(0.6 * STEPS_PER_SECOND);
/** A roll that has not ended after this many steps is cut off (it cannot happen with the real rules). */
export const ROLL_CAP_STEPS = 20 * STEPS_PER_SECOND;

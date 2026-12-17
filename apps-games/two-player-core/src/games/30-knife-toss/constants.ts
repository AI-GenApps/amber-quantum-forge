/** Knife Toss numbers. Angles are in degrees, times in fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
export const LOG_RADIUS = 28;
/** Turning speed of the log, in degrees a second. */
export const BASE_SPEED = 110;
/** Turning speed once the leader has `FAST_AT` points. */
export const FAST_SPEED = 180;
export const FAST_AT = 10;
/** The turning direction flips every 3 to 5 seconds. */
export const FLIP_MIN_TICKS = 3 * STEPS_PER_SECOND;
export const FLIP_MAX_TICKS = 5 * STEPS_PER_SECOND;
/** A flip eases through zero speed over 0.5 s. */
export const EASE_TICKS = STEPS_PER_SECOND / 2;
/** A thrown blade flies for 0.12 s. */
export const FLIGHT_TICKS = 7;
/** At least 0.2 s between two throws of one seat. */
export const COOLDOWN_TICKS = 12;
export const BLADES_PER_LOG = 7;
export const OBSTACLES = 3;
/** A log splits once this many thrown blades are stuck in it. */
export const SLOTS = 8;
/** A blade sticks only if it is at least this far (degrees) from every blade in the log. */
export const SEPARATION = 22;
export const WIN_POINTS = 20;
/** The round ends after 120 s of play. */
export const GUARD_TICKS = 120 * STEPS_PER_SECOND;
/** World angle of the seat's edge: seat 1 throws from the bottom, seat 2 from the top. */
export const FACING = { p1: 270, p2: 90 } as const;

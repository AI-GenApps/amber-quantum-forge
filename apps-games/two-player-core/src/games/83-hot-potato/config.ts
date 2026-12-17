/** Numbers for game 83. All durations are fixed steps (60 per second). */

/** The hidden fuse lasts 7 to 13 s. */
export const FUSE_MIN_TICKS = 420;
export const FUSE_MAX_TICKS = 780;
/** The potato is "warm" until 3 s remain, "hot" until 1.2 s remain, then "flaming". */
export const HOT_BELOW_TICKS = 180;
export const FLAMING_BELOW_TICKS = 72;
/** The throw meter's sweep (left to right and back) takes 1.4 s at the first throw. */
export const BASE_PERIOD_TICKS = 84;
/** Each good pass shortens the sweep by 0.1 s, down to 0.7 s. */
export const PERIOD_STEP_TICKS = 6;
export const MIN_PERIOD_TICKS = 42;
/** The green zone is 26% of the bar at first, 2 points smaller per pass, down to 14%. */
export const BASE_ZONE = 0.26;
export const ZONE_STEP = 0.02;
export const MIN_ZONE = 0.14;
/** A fumbled throw locks the holder out for 0.5 s. */
export const FUMBLE_LOCK_TICKS = 30;
/** A good throw flies for 0.5 s; nobody holds the potato then. */
export const FLIGHT_TICKS = 30;
/** The round result stays up for 1.3 s. */
export const ROUND_END_TICKS = 78;

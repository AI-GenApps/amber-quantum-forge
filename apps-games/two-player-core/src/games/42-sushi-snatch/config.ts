/** Numbers for game 42. All durations are fixed steps (60 per second). */

/** First seat to this many points wins. */
export const POINTS_TO_WIN = 15;
/** Slots on the turntable ring. */
export const SLOTS = 12;
/** Degrees between two neighbouring slots. */
export const SLOT_DEGREES = 360 / SLOTS;
/** The ring turns 70 degrees per second (a lap in about 5.1 s). */
export const RING_DEGREES_PER_STEP = 70 / 60;
/** At most this many dishes on the ring. */
export const MAX_DISHES = 6;
/** A new dish every 0.9 s, give or take 0.3 s. */
export const SPAWN_MIN_TICKS = 36;
export const SPAWN_MAX_TICKS = 72;
/** The first dish shows 0.5 s after the countdown. */
export const FIRST_SPAWN_TICKS = 30;
/** An uneaten dish disappears after 8 s. */
export const DISH_LIFE_TICKS = 480;
/** A tap that hits nothing locks the seat out for 0.4 s. */
export const MISS_LOCKOUT_TICKS = 24;
/** An eaten dish flashes its value for 0.5 s. */
export const FLASH_TICKS = 30;

/** Dish mix, in percent: slice, rice ball, decoy. */
export const DISH_WEIGHTS = [55, 20, 25] as const;

/** What eating a dish scores. */
export const DISH_VALUES = { slice: 1, rice: 3, decoy: -1 } as const;

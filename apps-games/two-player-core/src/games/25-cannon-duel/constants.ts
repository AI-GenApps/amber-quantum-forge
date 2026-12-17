import { degToRad } from "../../kits/aim/aim";
import { createTimingBar } from "../../kits/aim/timing";
import type { WindConfig } from "../../kits/aim/wind";

/** Arena units. Every shooter plays in their own frame: own cannon at the left, rival at the right. */
export const ARENA_WIDTH = 100;
export const ARENA_HEIGHT = 70;
/** y of the flat ground (y grows downwards). */
export const GROUND_Y = 62;
export const OWN_CANNON_X = 8;
export const RIVAL_CANNON_X = 92;
/** Centre of a cannon's hit circle. */
export const CANNON_Y = GROUND_Y - 2.5;
export const HIT_RADIUS = 3.5;
/** Distance from the cannon centre to the muzzle where the shell starts. */
export const MUZZLE_LENGTH = 4.5;

export const GRAVITY = 40;
/** Launch speed at full power, units per second. */
export const MAX_SPEED = 70;
/** One fixed step, seconds. */
export const STEP_SECONDS = 1 / 60;
export const MAX_FLIGHT_STEPS = 900;

export const WIND_CONFIG: WindConfig = { maxStrength: GRAVITY * 0.12, maxChange: 0.4 };

export const RIDGE_HEIGHT_MIN = 8;
export const RIDGE_HEIGHT_MAX = 24;
export const RIDGE_CENTER_MIN = 40;
export const RIDGE_CENTER_MAX = 60;
export const RIDGE_HALF_WIDTH = 22;

export const ANGLE_MIN = degToRad(15);
export const ANGLE_MAX = degToRad(80);
export const POWER_MIN = 0.2;
export const POWER_MAX = 1;

/** Steps for one full sweep of each bar: 1.3 s and 1.0 s. */
export const ANGLE_PERIOD = 78;
export const POWER_PERIOD = 60;
/** An unlocked bar locks itself after 4 s. */
export const AUTO_LOCK_TICKS = 240;
/** The result beat after a miss, 1 s. */
export const BEAT_TICKS = 60;
/** Shots each seat may take in a round before it is a draw. */
export const MAX_SHOTS = 10;

export const ANGLE_BAR = createTimingBar({
  period: ANGLE_PERIOD,
  center: 0.5,
  perfectWidth: 0.1,
  goodWidth: 0.2,
});
export const POWER_BAR = createTimingBar({
  period: POWER_PERIOD,
  center: 0.5,
  perfectWidth: 0.1,
  goodWidth: 0.2,
});

export const MATCH = { pointsToWin: 3, maxRounds: 5 } as const;

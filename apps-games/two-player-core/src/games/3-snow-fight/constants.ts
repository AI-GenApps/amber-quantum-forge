import { degToRad } from "../../kits/aim/aim";

/** Arena units. Every flight is worked out in the thrower's own frame: own thrower left, rival right. */
export const ARENA_WIDTH = 100;
export const ARENA_HEIGHT = 60;
/** y (down) of the snow where the throwers stand, before the per-round jitter. */
export const GROUND_Y = 48;
/** Each thrower's ground is raised or lowered by up to this much each round. */
export const PAD_JITTER = 4;
export const OWN_X = 10;
export const RIVAL_X = 90;

export const MOUND_HEIGHT_MIN = 6;
export const MOUND_HEIGHT_MAX = 18;
export const MOUND_CENTER_MIN = 42;
export const MOUND_CENTER_MAX = 58;
export const MOUND_HALF_WIDTH = 16;

/** Launch speed at full power, units per second. */
export const MAX_SPEED = 60;
export const GRAVITY = 40;
export const STEP_SECONDS = 1 / 60;
export const MAX_FLIGHT_STEPS = 600;
/** The ball leaves from just above the thrower's head. */
export const LAUNCH_HEIGHT = 10;

export const HIT_RADIUS = 4.5;
/** The hit circle is centred this high above the thrower's base. */
export const HIT_HEIGHT = 5;
export const SPLASH_RADIUS = 9;

export const HEALTH = 100;
export const DAMAGE_HIT = 34;
export const DAMAGE_SPLASH = 12;

/** A pull shorter than this is cancelled; a pull this long is full power. */
export const MIN_PULL = 8;
export const MAX_PULL = 40;
export const ANGLE_MIN = degToRad(10);
export const ANGLE_MAX = degToRad(80);

/** 8 s to aim, a 0.6 s beat after a landing, 14 throws each at most. */
export const AIM_TICKS = 8 * 60;
export const BEAT_TICKS = 36;
export const MAX_THROWS = 14;

/** The dotted preview shows only the first 30% of the flight. */
export const PREVIEW_SHARE = 0.3;
export const PREVIEW_EVERY = 3;

export const MATCH = { pointsToWin: 2, maxRounds: 3 } as const;

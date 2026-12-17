import type { SoldierType } from "./types";

/** Lane units. Each seat's lane runs from its own wall (0) to the rival's wall (LANE_LENGTH). */
export const LANE_LENGTH = 380;
/** Fixed steps per second; every duration below is in steps. */
export const STEPS_PER_SECOND = 60;

/** First to this many points wins (tuning value, playtest target 60 to 90 s). */
export const POINTS_GOAL = 15;
/** After 120 s the leader wins; equal points go to sudden death. */
export const GUARD_TICKS = 120 * STEPS_PER_SECOND;

export const MATCH = { pointsToWin: 1, maxRounds: 1 } as const;

/** One soldier is sent into each lane every 2.2 s, the first one after 1 s. */
export const SPAWN_INTERVAL = 132;
export const SPAWN_FIRST = 60;
/** Enough scheduled soldiers to outlast the 120 s guard (and a little sudden death). */
export const SPAWN_COUNT = 64;
export const WOBBLE = 20;

export interface SoldierSpec {
  /** Lane units per second at the start of the round. */
  readonly speed: number;
  readonly hp: number;
  readonly points: number;
  /** Relative chance in the seeded schedule. */
  readonly weight: number;
}

export const SOLDIERS: Readonly<Record<SoldierType, SoldierSpec>> = {
  grunt: { speed: 38, hp: 1, points: 1, weight: 5 },
  runner: { speed: 64, hp: 1, points: 1, weight: 3 },
  heavy: { speed: 28, hp: 2, points: 2, weight: 2 },
};
export const SOLDIER_TYPES: readonly SoldierType[] = ["grunt", "runner", "heavy"];

/** Walking speeds rise 8% every 10 s, up to double. */
export const SPEED_RISE = 0.08;
export const SPEED_RISE_TICKS = 10 * STEPS_PER_SECOND;
export const SPEED_CAP = 2;

/** Holding charges from 0 to 1 in 1.2 s; 1.5 s fires by itself at full power. */
export const CHARGE_TICKS = 72;
export const AUTO_FIRE_TICKS = 90;
/** A charge under 0.1 s is a dud and fires at power 0. */
export const DUD_TICKS = 6;
/** The ball lands this long after firing, 0.45 s, wherever it goes. */
export const FLIGHT_TICKS = 27;
/** The cannon reloads 0.5 s after a shot; it must outlast the flight so one ball is in the air. */
export const RELOAD_TICKS = 30;

export const RANGE_MIN = 60;
export const RANGE_SPAN = 300;
export const SPLASH_RADIUS = 40;

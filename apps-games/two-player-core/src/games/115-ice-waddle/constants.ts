/** Tuning for Ice Waddle. World frame: the rink is 100 wide and 160 high, y grows downward, seat 1 at the bottom. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const RINK_WIDTH = 100;
export const RINK_HEIGHT = 160;
export const HOLE = { x: 50, y: 80, r: 14 } as const;
export const START: Readonly<Record<"p1" | "p2", { x: number; y: number }>> = {
  p1: { x: 50, y: 130 },
  p2: { x: 50, y: 30 },
};

export const BIRD_RADIUS = 5;
/** Walking speed at a full stick, and how fast the bird reaches it (about 0.1 s). */
export const WALK_SPEED = 36;
export const WALK_ACCEL = 360;
/** Deceleration while sliding on the ice. */
export const SLIDE_DECEL = 14;
export const WALL_RESTITUTION = 0.5;
export const BIRD_RESTITUTION = 0.8;

export const FISH_ON_ICE = 3;
/** A bird takes a fish when their centres are closer than this. */
export const FISH_TAKE_DISTANCE = 6;
export const FISH_RESPAWN_TICKS = Math.round(0.4 * STEPS_PER_SECOND);
export const FISH_HOLE_GAP = 14;
export const FISH_WALL_GAP = 10;
export const FISH_APART = 20;
export const SPAWN_ATTEMPTS = 200;
/** Where a fish goes when no random point fits (never reached in normal play). */
export const SPAWN_FALLBACK = { x: 20, y: 20 } as const;

export const FALL_LOSS = 2;
export const OUT_TICKS = Math.round(1.5 * STEPS_PER_SECOND);
export const IMMUNE_TICKS = 1 * STEPS_PER_SECOND;

/** Fish needed to win (the study value; a tuning knob, also settable through the game options). */
export const TARGET_FISH = 30;
export const GUARD_TICKS = 120 * STEPS_PER_SECOND;

export const STICK_TOLERANCE = 1e-6;

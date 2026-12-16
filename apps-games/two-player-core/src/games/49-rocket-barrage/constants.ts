/**
 * Rocket Barrage numbers. The field is 100 wide and 160 high in the world frame (seat 1's frame):
 * seat 1's launcher is near the bottom edge and shoots up, seat 2's near the top and shoots down.
 * Distances are field units, times are fixed steps (60 a second); speeds are units per step.
 */
export const STEPS_PER_SECOND = 60;
export const FIELD_WIDTH = 100;
export const FIELD_HEIGHT = 160;
export const LAUNCHER_Y = { p1: 148, p2: 12 } as const;
export const WHEEL_RADIUS = 8;
/** The wheel slides along its rail: x = 50 + 30 sin(2 pi t / 4 s + phase). */
export const RAIL_CENTRE = 50;
export const RAIL_SWING = 30;
export const WHEEL_PERIOD = 4 * STEPS_PER_SECOND;
/** The rocket heading sweeps -50 to +50 degrees off straight at the rival, once every 1.8 s. */
export const HEADING_LIMIT = 50;
export const HEADING_PERIOD = Math.round(1.8 * STEPS_PER_SECOND);
/** The two seats do not sweep in step: seat 2's sweep starts this many steps later. */
export const HEADING_START = { p1: 0, p2: 36 } as const;
export const ROCKET_SPEED = 85 / STEPS_PER_SECOND;
export const ROCKET_RADIUS = 1.5;
/** A rocket whose centre is this close to the rival wheel centre hits it. */
export const HIT_DISTANCE = WHEEL_RADIUS + ROCKET_RADIUS;
/** Rockets of opposite seats that meet within this distance explode each other. */
export const CANCEL_DISTANCE = 3;
export const COIN_RADIUS = 4;
export const COIN_Y = 80;
export const COIN_X_RANGE = { min: 25, max: 75 } as const;
export const COIN_DELAY = 3 * STEPS_PER_SECOND;
export const COIN_DISTANCE = COIN_RADIUS + ROCKET_RADIUS;
export const RELOAD_TICKS = Math.round(0.8 * STEPS_PER_SECOND);
export const FLASH_TICKS = Math.round(0.4 * STEPS_PER_SECOND);
export const TARGET_HITS = 10;
/** Both seats reach the target on one step: replay from this score, to this many hits. */
export const REPLAY_HITS = 8;
export const REPLAY_TARGET = 9;
/** A stalled match ends after 90 s: more hits wins, level is a draw. */
export const GUARD_TICKS = 90 * STEPS_PER_SECOND;

/**
 * The fixed numbers of the simulation (see `.agents/games/crowd-cannon/game-design.md`).
 * Everything is an integer: positions are Q8 fixed point (1 unit = 256 sub-units), hit points are
 * in tenths of a "hit" (one friendly contact deals 10), and time is whole ticks.
 */
export const GAME_ID = "crowd-cannon";

/** Simulation ticks per second. The simulation never reads a clock. */
export const TICK_RATE = 60;

/** Fixed point: sub-units per arena unit (Q8). */
export const FIXED_ONE = 256;

/** Arena size in arena units. Origin top-left, y grows downward; the tower is at the top. */
export const ARENA_WIDTH = 1000;
export const ARENA_HEIGHT = 1800;

/** y of the line the cannon slides along, and of the line enemies must not cross. */
export const CANNON_Y = 1680;

/** Hard cap on one run, in ticks (3 minutes). A run that is not won by then is lost. */
export const MAX_RUN_TICKS = 10_800;

/** The campaign has 60 levels in 4 worlds of 15. */
export const LEVEL_COUNT = 60;
export const WORLD_COUNT = 4;
export const LEVELS_PER_WORLD = 15;

/** Live-unit caps (the renderer pools exactly this many sprites). */
export const MAX_FRIENDLY_UNITS = 400;
export const MAX_ENEMY_UNITS = 200;

/** Converts arena units to fixed point. */
export const toFixed = (units: number): number => units * FIXED_ONE;

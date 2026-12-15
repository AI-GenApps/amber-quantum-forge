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

/** Y of the line where glims hit the tower, and where they leave the field. */
export const TOWER_Y = 260;
export const FIELD_TOP_Y = 40;
/** Y where a glim leaves the cannon, and where enemies spawn (the tower doorway). */
export const MUZZLE_Y = 1650;
export const SPAWN_Y = 280;

/** Cannon travel: x range, speed (units per tick), start x. */
export const CANNON_MIN_X = 60;
export const CANNON_MAX_X = 940;
export const CANNON_SPEED = 16;
export const CANNON_START_X = 500;
export const BASE_INTEGRITY = 12;
export const SWAP_COOLDOWN = 20;

/** Input quantisation: aim is 0..AIM_MAX (1023). */
export const AIM_MAX = 1023;
/** A recorded move holds the input for 1..MAX_SEGMENT_TICKS ticks. */
export const MAX_SEGMENT_TICKS = 31;
/** A replay longer than this many moves is refused (`too_long`). */
export const MAX_MOVES = 4000;

/** Charge meter. */
export const CHARGE_MAX = 100_000;
export const CHARGE_PASSIVE = 50;
export const CHARGE_GATE_CLONE = 25;
export const CHARGE_OVERLOAD = 100;

/** Unit kinds (indices into the tables below). */
export const MURKLING = 0;
export const CRAWLER = 1;
export const HULK = 2;
export const WARDEN = 3;
export const ENEMY_KIND_COUNT = 4;

/** Enemy tables, indexed by kind. Speeds are Q8 units per tick. */
export const ENEMY_HP = [10, 10, 80, 200] as const;
export const ENEMY_DAMAGE = [10, 10, 14, 20] as const;
export const ENEMY_RADIUS = [10, 8, 26, 36] as const;
export const ENEMY_SPEED = [512, 896, 320, 230] as const;
export const ENEMY_LEAK = [1, 1, 4, 6] as const;
export const ENEMY_CHARGE = [300, 300, 1500, 4000] as const;
/** What an enemy is worth in "hits" (glim contacts) of enemy budget. */
export const ENEMY_HITS = [1, 1, 8, 20] as const;

/** Glim numbers. */
export const GLIM_DAMAGE = 10;
export const GLIM_RADIUS = 9;
export const GLIM_SPEED = 1280;
export const GLIM_SPENT_TICKS = 12;
export const GLIM_BASE_HP = 10;
/** Lateral velocity draws (Q8 units per tick) for a fresh glim. */
export const GLIM_SPREAD = [-128, -64, 0, 64, 128] as const;

/** Collision grid. */
export const GRID_SHIFT = 13; // 32 units * 256 = 2^13
export const GRID_COLS = 32;
export const GRID_ROWS = 57;

/** Gate kinds. */
export const GATE_MUL = 0;
export const GATE_ADD = 1;
export const GATE_SUB = 2;
export const GATE_HALF = 3;
export const GATE_SPLIT = 4;
export const GATE_REFILL_TICKS = 180;
export const SPLIT_SPEED = 192;
/** Barriers are 24 units thick with 30 hit points. */
export const BARRIER_HALF_THICKNESS = 12;
export const BARRIER_HP = 30;
export const MAX_GATES = 8;

/** Champions (0 = none). */
export const NO_CHAMPION = 0;
export const GOLEM = 1;
export const WEAVER = 2;
export const KNIGHT = 3;
export const BELL = 4;
export const HERON = 5;
export const CHAMPION_COUNT = 5;

/** Run status. */
export const PLAYING = 0;
export const WON = 1;
export const LOST = 2;

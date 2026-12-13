/** Board size: 5 columns of 7 cells. A column is a stack, so gravity needs no extra state. */
export const COLS = 5;
export const ROWS = 7;

/** Tiers run 1 (lowest) to MAX_TIER. Fusing the top tier keeps the tier but still removes tiles. */
export const MAX_TIER = 12;
/** Reaching this tier sets `won`; the game itself keeps going. */
export const WIN_TIER = 10;

/** The next tile and the 2-tile preview. */
export const QUEUE_LENGTH = 3;

/** Largest tier jump of one fuse: a group of 2 gains 1, of 3 gains 2, of 4 or more gains 3. */
export const MAX_JUMP = 3;

/** Points for placing a tile (not awarded for the drop that overflows). */
export const DROP_POINTS = 1;

/** Weights of spawned tiers 1..5 (the draw only uses the first `spawnCap` of them). */
export const SPAWN_WEIGHTS: readonly number[] = [34, 28, 20, 12, 6];

/** Hard bound on a chain: every link removes at least one tile, so it cannot exceed this. */
export const MAX_CHAIN = COLS * (ROWS + 1);

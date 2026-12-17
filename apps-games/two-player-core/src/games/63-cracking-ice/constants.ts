/** Floor, character and timing numbers for game 63. World units; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const COLS = 6;
export const ROWS = 9;
export const TILE = 16;
export const FLOOR_W = COLS * TILE;
export const FLOOR_H = ROWS * TILE;
export const TILE_COUNT = COLS * ROWS;

export const CHAR_R = 5;
/** Top speed, about 3.4 tiles per second; the same cap for a bot. */
export const MAX_SPEED = 55;
/** Full speed in about 0.1 s. */
export const ACCEL = MAX_SPEED / 0.1;
export const SHOVE_RESTITUTION = 0.6;

/** 0.6 s from the first step on a whole tile until it breaks. */
export const CRACK_TICKS = 36;
/** 60 s with both seats standing: a drawn replay. */
export const GUARD_TICKS = 60 * STEPS_PER_SECOND;

/** Tile values: whole, broken, or cracked with this many steps left (1 to `CRACK_TICKS`). */
export const WHOLE = -1;
export const BROKEN = 0;

/** Seat 1 on the third tile of the bottom row, seat 2 half a turn away on the top row. */
export const START_P1 = { x: 2.5 * TILE, y: (ROWS - 0.5) * TILE };
export const START_P2 = { x: FLOOR_W - START_P1.x, y: FLOOR_H - START_P1.y };

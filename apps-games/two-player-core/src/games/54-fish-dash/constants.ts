/** Fish Dash numbers. Distances are lane units (1 unit = 0.1 m), time is in 60 Hz steps. */
export const LANE_W = 100;
/** Fish radius. */
export const FISH_R = 4;
/** Forward speed in units per second, and while stunned. */
export const FORWARD_SPEED = 60;
export const STUN_SPEED = 12;
/** A coral hit slows the fish for 0.7 s. */
export const STUN_TICKS = 42;
/** Sideways speed cap in units per step (90 units a second), the same for a bot. */
export const LATERAL_PER_TICK = 90 / 60;
/** The wall of chasers starts this far behind the fish and speeds up with time. */
export const START_GAP = 40;
export const WALL_START_SPEED = 56;
export const WALL_ACCEL = 0.4;
/** A round that nobody has lost after 60 s is decided on the gap. */
export const GUARD_TICKS = 3600;
/** Metres per lane unit, for the distance shown. */
export const METRES_PER_UNIT = 0.1;

/** Coral rows: spacing, block widths, thickness and the free span every row leaves. */
export const FIRST_ROW = 80;
export const ROW_SPACING_MIN = 40;
export const ROW_SPACING_MAX = 70;
export const BLOCK_W_MIN = 12;
export const BLOCK_W_MAX = 24;
export const ROW_HALF = 4;
export const MIN_FREE_SPAN = 30;
/** Largest sideways distance between the usable parts of two rows that follow each other. */
export const MAX_REACH = 30;
/** Rows are generated until this distance, beyond what a 60 s round can swim. */
export const ROW_LIMIT = 3800;
/** How many rows ahead a seat's view lists. */
export const VIEW_ROWS = 10;
/** A row is behind the fish once it is this far past it. */
export const PASSED_AHEAD = -(ROW_HALF + FISH_R);

/**
 * Frog Flies numbers. The meadow is 100 wide and 160 high (y grows downward), distances are meadow
 * units, time is in 60 Hz steps. Speeds are written per step (a value per second divided by 60).
 */
export const MEADOW_W = 100;
export const MEADOW_H = 160;

/** Each frog sits on its own edge: seat 1 at the bottom, seat 2 at the top. */
export const EDGE_Y = { p1: 152, p2: 8 } as const;
/** The frog's body: it counts as hit when a tongue tip comes this close to its centre. */
export const FROG_R = 9;
export const SLIDE_MIN = 12;
export const SLIDE_MAX = 88;
export const SLIDE_START = 50;
/** 60 units per second. */
export const SLIDE_PER_TICK = 1;

/**
 * The tongue reaches the rival's edge (the edges are 144 apart), so a blow on the rival frog is
 * possible. The rules file says "110, past the middle", which could never touch the rival; this is
 * the one deliberate change to it.
 */
export const TONGUE_REACH = 140;
/** 150 units per second out, 200 back. */
export const OUT_PER_TICK = 2.5;
export const BACK_PER_TICK = 200 / 60;
/** The tongue holds fully out for 0.15 s. */
export const HOLD_TICKS = 9;
/** A frog shoots again 0.4 s after its tongue is fully back. */
export const COOLDOWN_TICKS = 24;
/** A blow stuns the rival for 1.0 s. */
export const STUN_TICKS = 60;
/** The tongue tip catches the fly this close, and hits a frog this close to its centre. */
export const CATCH_R = 5;

export const FLY_R = 3;
/** 24 units per second. */
export const FLY_PER_TICK = 24 / 60;
export const FLY_BOX = { left: 10, right: 90, top: 30, bottom: 130 } as const;
export const FLY_HOME = { x: 50, y: 80 } as const;
/** The fly changes heading every 0.8 to 1.5 s. */
export const TURN_MIN = 48;
export const TURN_MAX = 90;
/** After a catch the fly comes back at the centre 0.8 s later. */
export const RESPAWN_TICKS = 48;

/** The first seat to this many points wins. */
export const TARGET_POINTS = 10;
/** A match still undecided after 120 s goes to the leader. */
export const GUARD_TICKS = 7200;

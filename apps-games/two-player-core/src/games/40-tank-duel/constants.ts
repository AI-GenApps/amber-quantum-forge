/**
 * Tank Duel in world units, y growing downwards. The arena is 100 by 160; seat 1 starts at the
 * bottom facing up, seat 2 at the top facing down. Every view is turned into the seat's own frame
 * (own tank at the bottom), so one bot and one view serve both seats.
 */
export const WIDTH = 100;
export const HEIGHT = 160;
export const DT = 1 / 60;
const DEG = Math.PI / 180;

export const TANK_RADIUS = 5;
export const TANK_SPEED = 34;
/** About 0.15 s from standstill to full speed. */
export const TANK_ACCEL = TANK_SPEED / 0.15;
export const HIT_POINTS = 3;
export const START_X = 50;
export const START_Y = 20;

/** Turret turn per fixed step: 240 degrees a second with a stick, 150 on its own. */
export const TURRET_TURN = 240 * DEG * DT;
export const AUTO_TURN = 150 * DEG * DT;
/** The one-stick turret fires on its own when the barrel is within 8 degrees of the rival. */
export const AUTO_CONE = 8 * DEG;
/** The aim stick fires while its deflection is above 35%. */
export const FIRE_DEFLECTION = 0.35;

export const SHELL_RADIUS = 1.5;
export const SHELL_SPEED = 100;
export const SHELL_RANGE = 110;
/** Reload 0.8 s; at most two shells of one tank in flight. */
export const RELOAD_TICKS = 48;
export const MAX_SHELLS = 2;
export const KNOCKBACK = 4;
/** Immunity after a hit: 1 s. */
export const IMMUNE_TICKS = 60;
/** The round guard: 40 s. */
export const ROUND_TICKS = 40 * 60;

export interface Rock {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Laid out by half-turn symmetry about (50, 80); the middle lane stays open. */
export const ROCKS: readonly Rock[] = [
  { x: 26, y: 118, r: 9 },
  { x: 74, y: 42, r: 9 },
  { x: 72, y: 96, r: 6 },
  { x: 28, y: 64, r: 6 },
];

/** Decoration only: the start pads of the Table layer. */
export const PADS: readonly { x: number; y: number }[] = [
  { x: 30, y: 150 },
  { x: 70, y: 150 },
  { x: 30, y: 10 },
  { x: 70, y: 10 },
];

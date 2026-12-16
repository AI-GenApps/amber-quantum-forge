/**
 * Car Clash in world units, y growing UP (the floor is y = 0). The arena is a pill: a floor 140
 * long, a ceiling 70 above it, end walls with rounded corners. Seat 1's car starts on the left
 * facing right, seat 2's on the right facing left. Every view is handed to a seat in its own
 * frame (own car on the left, facing right), so one bot and one view serve both seats.
 */
export const ARENA_LENGTH = 140;
export const ARENA_HEIGHT = 70;
export const ARENA_CORNER = 20;
export const GRAVITY = 90;

export const DT = 1 / 60;
export const SUBSTEPS = 3;
export const SUB_DT = DT / SUBSTEPS;

/** The car: a rigid body of mass 1 with circles for the wheels, the hull and the head. */
export const CAR_INERTIA = 25;
export const WHEEL_RADIUS = 3;
export const HULL_RADIUS = 2.5;
export const HEAD_RADIUS = 3;
export const REST_HEIGHT = 5.5;
export const START_X: Readonly<Record<"p1" | "p2", number>> = { p1: 30, p2: 110 };

export const DRIVE_ACCEL = 60;
export const DRIVE_SPEED = 45;
export const DRIVE_BRAKE = 30;
export const JUMP_SPEED = 55;
/** Taps are ignored for 0.15 s after a jump tap. */
export const JUMP_LOCK_TICKS = 9;
export const FLIP_SPEED = (200 * Math.PI) / 180;
export const FLIP_TICKS = 27;

export const FLOOR_BOUNCE = 0.1;
export const CAR_BOUNCE = 0.2;
export const HULL_FRICTION = 0.3;
export const ANGULAR_DRAG = 0.4;
/** In the air without a flip in progress, a spin keeps this share of itself each step (it dies away). */
export const AIR_SPIN_KEEP = 0.9;

/** A head hit: a body touching the rival's head at this closing speed or more. */
export const HIT_SPEED = 20;
/** The rival's head touching a surface scores at most once per 1.5 s. */
export const HEAD_COOLDOWN_TICKS = 90;
export const TARGET_HITS = 5;
/** 1.0 s freeze with a flash after a point. */
export const FREEZE_TICKS = 60;
/** The 150 s guard. */
export const GUARD_TICKS = 150 * 60;

/** The seesaw: 50 long on a pivot 12 high, rocking up to 25 degrees. */
export const PLANK_HALF = 25;
export const PLANK_PIVOT_X = ARENA_LENGTH / 2;
export const PLANK_PIVOT_Y = 12;
export const PLANK_RADIUS = 1.5;
export const PLANK_MAX = (25 * Math.PI) / 180;
export const PLANK_SPRING = 90;
export const PLANK_DAMPING = 12;
/** How far a car's weight at the plank's end tips its target angle (radians per unit of arm). */
export const PLANK_LOAD_GAIN = 0.02;

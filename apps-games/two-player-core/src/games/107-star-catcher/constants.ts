import type { PerSeat } from "../../match/seats";

/** Open space 100 wide and 160 high; y grows downwards, seat 1 starts at the bottom, seat 2 at the top. */
export const WIDTH = 100;
export const HEIGHT = 160;
export const STARTS: PerSeat<{ readonly x: number; readonly y: number }> = {
  p1: { x: 50, y: 130 },
  p2: { x: 50, y: 30 },
};

export const DT = 1 / 60;
export const COMET_RADIUS = 4;
/** Top speed in units per second, and about 0.2 s to reach it. */
export const COMET_SPEED = 45;
export const COMET_ACCEL = COMET_SPEED / 0.2;
/** A comet that meets a wall loses half its speed along it. */
export const WALL_BOUNCE = 0.5;

export const TARGET_STARS = 7;
/** A comet takes the star when their centres are closer than this. */
export const STAR_TOUCH = 6;
/** The star cannot be taken during its first 0.6 s, and the next appears 0.5 s after one is taken. */
export const STAR_FADE = 36;
export const STAR_GAP = 30;
export const FIRST_STAR_AT = 60;
export const STAR_FROM_HOLE = 18;
export const STAR_FROM_COMET = 20;
export const STAR_FROM_LAST = 15;
export const STAR_MARGIN = 10;

export const HOLES = 2;
export const HOLE_RADIUS = 8;
export const HOLE_SPEED = 12;
export const PULL_RANGE = 22;
export const PULL = 4;

/** Swallowed: out of the field for 1.5 s, then back at the start with 1.0 s of immunity. */
export const STUN_STEPS = 90;
export const IMMUNE_STEPS = 60;

/** 90 s: a stalled match ends and the leader wins. */
export const GUARD_STEPS = 5400;

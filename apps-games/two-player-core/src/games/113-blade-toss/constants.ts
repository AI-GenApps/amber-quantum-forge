import type { HeuristicLevel } from "../../bot/heuristic";
import type { LevelTable } from "../../bot/types";
import type { Seat } from "../../match/seats";
import type { MatchConfig } from "../../match/types";

/** The field in world units, y growing down: seat 1 holds the bottom end, seat 2 the top. */
export const WIDTH = 100;
export const LENGTH = 190;

/** A seat's hand moves along a line this far in from its end, between these x values. */
export const HAND_INSET = 14;
export const HAND_MIN = 14;
export const HAND_MAX = 86;
export const HAND_SPEED = 140;
/** The cross-guard stands this far in front of the hand and is this wide in all (half width below). */
export const GUARD_REACH = 14;
export const GUARD_HALF = 12;

/** Each target is a disc with a bull inside it. */
export const TARGET_RADIUS = 12;
export const BULL_RADIUS = 4;
/** The two targets in the corners of each seat's own end, in the world frame. */
export const TARGETS: Readonly<
  Record<Seat, readonly { readonly x: number; readonly y: number }[]>
> = {
  p1: [
    { x: 16, y: 174 },
    { x: 84, y: 174 },
  ],
  p2: [
    { x: 16, y: 16 },
    { x: 84, y: 16 },
  ],
};

export const BLADE_LENGTH = 12;
/** A lift slower than this (points per second) is only a placement, not a throw. */
export const THROW_MIN_SWIPE = 300;
/** Throw speed (units per second) is the base plus the gain times the swipe speed, capped. */
export const THROW_BASE = 60;
export const THROW_GAIN = 0.35;
export const THROW_CAP = 150;
/** A throw leaves within this many degrees of straight ahead. */
export const THROW_MAX_ANGLE_DEG = 60;

export const PARRY_RESTITUTION = 0.5;
/** Steps until a blade is back in hand: 1.0 s after a parry, 0.6 s after a target, 1.2 s after the floor or a clash. */
export const PARRY_RELOAD = 60;
export const TARGET_RELOAD = 36;
export const FLOOR_RELOAD = 72;
/** A dropped blade slows by this much each step as it falls. */
export const DROP_DRAG = 0.9;

export const TARGET_POINTS = 5;
export const BULL_POINTS = 2;
export const RING_POINTS = 1;
/** A stalled match ends after 120 s: the leader wins. */
export const TIME_LIMIT = 7200;

export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

/** Bot, per level: how late it reads a blade (steps), aim error (degrees), the chance it defends a throw. */
export const BOT_TUNING: LevelTable<{
  readonly lag: number;
  readonly errorDeg: number;
  readonly parry: number;
}> = {
  1: { lag: 21, errorDeg: 10, parry: 0.34 },
  2: { lag: 12, errorDeg: 4, parry: 0.8 },
  3: { lag: 6, errorDeg: 1.5, parry: 1 },
};
/** The scorer's noise and random moves per level. */
export const BOT_NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.15, random: 0.02 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0, random: 0 },
};
/** A medium or hard bot that has waited this many steps for a safe moment throws anyway. */
export const BOT_PATIENCE = 150;

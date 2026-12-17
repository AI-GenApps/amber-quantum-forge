import type { Rng } from "@web-games/kit";
import type { HeuristicLevel } from "../../bot/heuristic";
import type { LevelTable } from "../../bot/types";
import { advanceBall } from "./ball";
import { CENTER_X, CENTER_Y, HOLD_LIMIT_TICKS } from "./constants";
import { applyInput, stepState } from "./rules";
import type { Ball, FlipSide, PinballState, PinballView } from "./types";

export interface PinballLevel {
  /** Steps the bot sees the table late (never below the 8-step floor). */
  readonly delay: number;
  /** Largest timing error of a flip, in steps, either way. */
  readonly error: number;
  /** Chance of missing an approach altogether. */
  readonly lapse: number;
  /** Steps the rollout of a plan looks ahead; 0 means no planning (a fixed flip). */
  readonly horizon: number;
  /** Steps a finger may stay down; the planner tries each. */
  readonly holds: readonly number[];
  /** How many lead times the planner tries. */
  readonly leads: number;
}

export const PINBALL_LEVELS: LevelTable<PinballLevel> = {
  1: { delay: 18, error: 7, lapse: 0.3, horizon: 0, holds: [6], leads: 0 },
  2: { delay: 11, error: 4, lapse: 0.04, horizon: 70, holds: [10], leads: 3 },
  3: { delay: 8, error: 2, lapse: 0, horizon: 130, holds: [8, HOLD_LIMIT_TICKS - 2], leads: 3 },
};

/** How noisy the planner's scores are: the hard bot scores plainly. */
export const PLAN_SCORING: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 0 },
  2: { noise: 0.15, random: 0 },
  3: { noise: 0.01, random: 0 },
};

/** The ball counts as arrived at the flippers once it crosses this row of its own frame. */
export const ZONE_Y = 150;
/** Steps a raise takes: the flip is started this far ahead of the touch. */
export const RAISE_TICKS = 5;
const SCAN_TICKS = 240;

/** What the bot knows when it plans one approach. */
export interface Approach {
  readonly view: PinballView;
  /** The ball as the bot believes it is now: the late reading flown forward along its free flight. */
  readonly ball: Ball;
  /** Steps until the ball crosses `ZONE_Y`. */
  readonly arrival: number;
  readonly side: FlipSide;
}

export interface Plan {
  readonly side: FlipSide;
  /** Steps from now until the finger goes down. */
  readonly flipIn: number;
  /** Steps the finger stays down. */
  readonly hold: number;
}

/** Free flight (walls and posts only) from a ball until it reaches the flipper row; null when it never does. */
export const arrivalOf = (ball: Ball): { ticks: number; ball: Ball } | null => {
  let current = ball;
  for (let ticks = 0; ticks < SCAN_TICKS; ticks += 1) {
    if (current.y >= ZONE_Y) return current.vy > 0 || ticks === 0 ? { ticks, ball: current } : null;
    if (current.vy <= 0 && current.y < CENTER_Y - 30) return null;
    current = advanceBall(current).ball;
  }
  return null;
};

/** Which flipper meets a ball: the one on the ball's side of the table's middle line. */
export const sideOf = (x: number): FlipSide => (x < CENTER_X ? "left" : "right");

/** The table as seat 1 sees it: the view's own frame is the world frame of seat 1. */
export const stateFromView = (view: PinballView): PinballState => {
  const flipper = (down: boolean, lift: number) => ({ lift, down, held: 0, locked: false });
  const pair = (side: PinballView["own"], fingers: boolean) => ({
    left: flipper(fingers && side.left.down, side.left.lift),
    right: flipper(fingers && side.right.down, side.right.lift),
  });
  return {
    tick: view.tick,
    ball: view.ball,
    flippers: { p1: pair(view.own, true), p2: pair(view.rival, false) },
    points: { p1: view.points.own, p2: view.points.rival },
    pause: 0,
    serve: { vx: 0, vy: 0 },
    lit: view.lit,
    winner: null,
    events: [],
  };
};

/** Candidate plans for one approach at a level. */
export const candidatePlans = (approach: Approach, level: PinballLevel): readonly Plan[] => {
  const base = Math.max(0, approach.arrival - RAISE_TICKS);
  const leads = [0, -2, 2, -4, 4].slice(0, Math.max(1, level.leads));
  const plans: Plan[] = [];
  for (const shift of leads) {
    for (const hold of level.holds) {
      plans.push({ side: approach.side, flipIn: Math.max(0, base + shift), hold });
    }
  }
  return plans;
};

/**
 * Plays a plan out on the core's own rules (the rival's flippers as they are now) and scores the
 * result: a rival drain is best, an own drain worst, otherwise how far and how centred the ball
 * leaves toward the rival's end.
 */
export const rollout = (approach: Approach, plan: Plan, level: PinballLevel, rng: Rng): number => {
  let sim: PinballState = {
    ...stateFromView({ ...approach.view, ball: approach.ball }),
    tick: 0,
  };
  const context = { rng };
  const steps = approach.arrival + level.horizon;
  for (let step = 0; step < steps; step += 1) {
    if (step === plan.flipIn) sim = applyInput(sim, "p1", flipAction(plan.side, true));
    if (step === plan.flipIn + plan.hold) sim = applyInput(sim, "p1", flipAction(plan.side, false));
    const next = stepState(sim, context);
    if (next.points.p1 !== sim.points.p1) return 1000 - step;
    if (next.points.p2 !== sim.points.p2) return -1000;
    sim = next;
    if (sim.ball.y < 30) break;
  }
  const { ball } = sim;
  const speed = Math.hypot(ball.vx, ball.vy);
  const centred = ball.y < 70 ? Math.abs(ball.x - CENTER_X) * 0.5 : 0;
  return CENTER_Y - ball.y + speed * 0.1 - centred;
};

export const flipAction = (side: FlipSide, down: boolean) =>
  ({ type: "flip", seat: "p1", side, down }) as const;

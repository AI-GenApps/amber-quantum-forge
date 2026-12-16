import type { HeuristicLevel } from "../../bot/heuristic";
import type { LevelTable } from "../../bot/types";
import { circlesOf, headOf } from "./geometry";
import { applyInput, stepState } from "./rules";
import type { Car, CarClashView, CarState, CarView } from "./types";

export interface CarLevel {
  /** Steps the bot sees the rival and the plank late (never below the 8-step floor for medium and hard). */
  readonly delay: number;
  /** Steps between two decisions. */
  readonly period: number;
  /** Largest lateness of a jump tap, in steps. */
  readonly error: number;
  /** Steps a rollout looks ahead; 0 means the scripted easy bot (no rollout). */
  readonly horizon: number;
  /** How many of the candidate plans are tried. */
  readonly plans: number;
}

export const CAR_LEVELS: LevelTable<CarLevel> = {
  1: { delay: 21, period: 10, error: 9, horizon: 0, plans: 0 },
  2: { delay: 12, period: 8, error: 4, horizon: 36, plans: 5 },
  3: { delay: 8, period: 6, error: 2, horizon: 44, plans: 8 },
};

/** How noisy the plan scores are: the hard bot scores plainly. */
export const CAR_SCORING: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 0 },
  2: { noise: 0.1, random: 0.02 },
  3: { noise: 0.01, random: 0 },
};

/** A short script: whether to hold the drive, and the steps (from now) at which to tap jump. */
export interface Plan {
  readonly drive: boolean;
  readonly taps: readonly number[];
}

/** Candidate plans, best-known first; a level tries the first `plans` of them. */
export const PLANS: readonly Plan[] = [
  { drive: true, taps: [] },
  { drive: false, taps: [] },
  { drive: true, taps: [0] },
  { drive: false, taps: [0] },
  { drive: true, taps: [6] },
  { drive: true, taps: [0, 10] },
  { drive: true, taps: [0, 16] },
  { drive: true, taps: [12] },
];

const carOf = (view: CarView): Car => {
  const { head: _head, ...car } = view;
  return car;
};

/** The arena as seat 1 sees it: the view's own frame is the world frame of seat 1. */
export const stateFromView = (view: CarClashView): CarState => ({
  tick: view.tick,
  cars: { p1: carOf(view.own), p2: carOf(view.rival) },
  plank: view.plank,
  hits: { p1: view.hits.own, p2: view.hits.rival },
  freeze: 0,
  winner: null,
  events: [],
});

const WIN = 1000;
/** Own wheels this close to the rival's head are as good as a hit. */
const REACH = 3;
/** The rival's body this close to the own head is a threat. */
const DANGER = 11;

const nearest = (
  from: ReturnType<typeof circlesOf>,
  to: { x: number; y: number },
  kinds: readonly string[],
): number => {
  let best = Number.POSITIVE_INFINITY;
  for (const circle of from) {
    if (!kinds.includes(circle.kind)) continue;
    best = Math.min(best, Math.hypot(circle.x - to.x, circle.y - to.y) - circle.r);
  }
  return best;
};

/** How good the end of a rollout looks: points first, then closing on the rival's head and keeping the own head clear. */
export const standing = (start: CarState, end: CarState, step: number): number => {
  const gained = end.hits.p1 - start.hits.p1;
  const lost = end.hits.p2 - start.hits.p2;
  if (gained !== lost) return (gained - lost) * WIN - step;
  const own = end.cars.p1;
  const rival = end.cars.p2;
  const reach = nearest(circlesOf(own), headOf(rival), ["wheel", "hull"]);
  const threat = nearest(circlesOf(rival), headOf(own), ["wheel", "hull"]);
  let score = -Math.max(0, reach - REACH);
  score -= Math.max(0, DANGER - threat) * 4;
  score += Math.cos(own.a) * 6;
  score -= own.headCool > 0 ? 20 : 0;
  return score;
};

/** Plays a plan out on the core's own rules (the rival keeps doing what it did) and scores the end. */
export const rollout = (view: CarClashView, plan: Plan, level: CarLevel): number => {
  const start = stateFromView(view);
  let sim: CarState = {
    ...start,
    cars: { ...start.cars, p1: { ...start.cars.p1, driving: plan.drive } },
  };
  for (let step = 0; step < level.horizon; step += 1) {
    if (plan.taps.includes(step)) sim = applyInput(sim, "p1", { type: "jump", seat: "p1" });
    const next = stepState(sim);
    if (next.hits.p1 !== sim.hits.p1 || next.hits.p2 !== sim.hits.p2)
      return standing(start, next, step);
    sim = next;
  }
  return standing(start, sim, level.horizon);
};

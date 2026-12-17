import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { HOOP_X, RIM_Y } from "./constants";
import { flyBall, pushed } from "./flight";
import type { FlowView, Mover, PushAction, Side } from "./types";

/** What each level does with what it sees. */
export interface Skill {
  /** Steps between decisions (reading the ball late). Medium keeps to about 4 taps a second. */
  readonly interval: number;
  /** Does the look-ahead know about the current? */
  readonly current: boolean;
  /** Taps planned ahead: 1 or 2. */
  readonly plan: 1 | 2;
}

export const SKILL: LevelTable<Skill> = {
  1: { interval: 21, current: false, plan: 1 },
  2: { interval: 15, current: true, plan: 1 },
  3: { interval: 8, current: true, plan: 2 },
};

/** Score blur (a share of the spread) and the chance of tapping at random. */
export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.45, random: 0.3 },
  2: { noise: 0.12, random: 0.03 },
  3: { noise: 0.03, random: 0 },
};

/** How far ahead a push is judged, and how often the flight is sampled, in steps. */
export const HORIZON = 45;
const SAMPLE = 3;
/** A ball this close to the hoop's centre line goes through when it rises past the rim. */
export const HOOP_OPEN = 6;
/** The price of rising past the rim line outside the opening. */
const MISS = 60;
/** How far under the rim line a ball must sink before an off-centre ball is pushed again. */
const LOW_WATER = 8;

/** The sides with a button that is ready, and "no tap" (null). */
export const options = (view: FlowView): (Side | null)[] => {
  const ready = (["left", "right"] as const).filter((side) => view.me.cooldown[side] === 0);
  return [null, ...ready];
};

const SIDES: readonly (Side | null)[] = [null, "left", "right"];

/**
 * How close a ball comes to going through the hoop if it flies on from here without another tap:
 * the best, over the next stretch, of "off-centre by x, and not yet up at the rim". Crossing the rim
 * line inside the opening is rewarded by how well centred it is. Smaller is better.
 */
export const flightCost = (ball: Mover, current: number): number => {
  let at = ball;
  let best = Number.POSITIVE_INFINITY;
  for (let t = 0; t < HORIZON; t += SAMPLE) {
    const off = Math.abs(at.x - HOOP_X);
    if (at.y <= RIM_Y) return off < HOOP_OPEN ? Math.min(best, off * 3 - 6) : MISS + off;
    best = Math.min(best, off * 2.5 + Math.max(0, at.y - (RIM_Y - 8)));
    at = flyBall(at, current, SAMPLE);
  }
  return best;
};

/** The value of tapping `side` (or not): the flight after it, and for two taps ahead the best follow-up. */
export const tapValue = (view: FlowView, side: Side | null, skill: Skill): number => {
  const ball = view.me.ball;
  if (ball === null) return 0;
  // A ball level with the rim or above has missed: let it sink and come at the hoop from below again.
  if (ball.y <= RIM_Y) return side === null ? 0 : -1;
  // Right under the rim and off to the side, a push can only carry it past the hoop: let it sink first.
  if (ball.y <= RIM_Y + LOW_WATER && Math.abs(ball.x - HOOP_X) >= HOOP_OPEN)
    return side === null ? 0 : -1;
  const current = skill.current ? view.current : 0;
  const after = pushed(ball, side);
  if (skill.plan === 1) return 0 - flightCost(after, current);
  const later = flyBall(after, current, skill.interval);
  let best = Number.POSITIVE_INFINITY;
  for (const next of SIDES) best = Math.min(best, flightCost(pushed(later, next), current));
  return 0 - best;
};

/**
 * Bot class M: a heuristic planner. It reads only its own tank (and the public current), tries
 * each ready button and "no tap" on a model of the ball's flight, and taps the one that leaves the
 * ball closest to going through the hoop. Once per reaction time, through the ordinary `push`.
 */
export const createFlowBot = (): Bot<FlowView, PushAction | null> => {
  let level: BotLevel = 2;
  let nextAt: number | null = null;
  let lastTick = 0;
  const scorer = createHeuristicBot<FlowView, Side | null>(
    { candidates: options, score: (view, side) => tapValue(view, side, SKILL[level]) },
    NOISE,
  );
  const reset = (): void => {
    nextAt = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng: Rng, nextLevel) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      level = nextLevel;
      if (view.result !== null || view.me.ball === null) return null;
      const { interval } = SKILL[level];
      if (nextAt === null || view.tick >= nextAt + interval) nextAt = view.tick + interval;
      if (view.tick < nextAt) return null;
      nextAt = view.tick + interval;
      const side = scorer.pick(view, rng, level);
      return side === null ? null : { type: "push", side };
    },
  };
};

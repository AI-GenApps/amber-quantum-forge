import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { HOME_X, HOME_Y, RACKET_SPEED, TABLE_WIDTH } from "./constants";
import { ballAtY, clamp, flyBall } from "./flight";
import { candidatePlans, hitNormal, PLAN_REACH, type Plan, scorePlan, TENNIS_LEVELS } from "./plan";
import type { Ball, TennisAction, TennisView } from "./types";

/** The row (own frame) where the bot meets the ball: in front of its end line, with room to swing. */
export const MEET_Y = 128;
/** The swing starts when the ball is this close to the racket. */
const SWING_RANGE = 30;
/** Steps between fresh bursts of aiming error, so the error wanders rather than buzzes. */
const NOISE_PERIOD = 12;

/** Plans are scored with the level's own taste; the easy bot has one plan and picks it. */
const PICKER_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0, random: 0 },
  2: { noise: 0.15, random: 0 },
  3: { noise: 0.02, random: 0 },
};

interface Arrival {
  readonly view: TennisView;
  readonly ball: Ball;
}

const pickerFor = (level: BotLevel) =>
  createHeuristicBot<Arrival, Plan>(
    {
      candidates: () => candidatePlans(TENNIS_LEVELS[level]),
      score: (arrival, plan) => scorePlan(arrival.view, arrival.ball, plan, TENNIS_LEVELS[level]),
    },
    PICKER_LEVELS,
  );

interface Reading {
  readonly tick: number;
  readonly ball: Ball | null;
}

/** Moves the racket by `velocity` (units per second) for one step, through the same `move` input. */
const swingBy = (view: TennisView, vx: number, vy: number): TennisAction => ({
  type: "move",
  x: view.own.x + vx / 60,
  y: view.own.y + vy / 60,
});

/**
 * Heuristic planner for table tennis. It sees the ball a few steps late, follows the core's own
 * flight function (heading, speed, spin curve) to the row where it meets the ball, weighs a fan of
 * returns by where they cross the rival's end line, and swings through the ball. Always acts
 * through `move`, under the same speed cap. It keeps a little history, so each seat needs its own
 * instance; the runner resets it every round.
 */
export const createTennisBot = (): Bot<TennisView, TennisAction | null> => {
  let readings: Reading[] = [];
  let noiseAt = -NOISE_PERIOD;
  let noise = 0;
  let planKey = "";
  let plan: Plan = { angle: 0, push: 0, sweep: 0 };
  const pickers = { 1: pickerFor(1), 2: pickerFor(2), 3: pickerFor(3) } as const;
  return {
    reset() {
      readings = [];
      noiseAt = -NOISE_PERIOD;
      planKey = "";
    },
    pick(view: TennisView, rng: Rng, level: BotLevel): TennisAction {
      const setting = TENNIS_LEVELS[level];
      readings.push({ tick: view.tick, ball: view.ball });
      readings = readings.filter((r) => r.tick > view.tick - setting.delay - 2);
      if (view.tick - noiseAt >= NOISE_PERIOD) {
        noiseAt = view.tick;
        noise = rng.float(-setting.error, setting.error);
      }
      const late = readings.find((r) => r.tick <= view.tick - setting.delay);
      const seen = late?.ball ?? null;
      if (view.phase !== "rally" || seen === null || seen.vy <= 3) {
        return { type: "move", x: HOME_X, y: HOME_Y };
      }
      // The path it saw has not changed since (that is what a late reading means), so run it on.
      let known = seen;
      for (let i = view.tick - (late?.tick ?? view.tick); i > 0; i -= 1) known = flyBall(known);
      const meet = ballAtY(known, MEET_Y);
      if (meet === null) {
        return { type: "move", x: clamp(known.x, 0, TABLE_WIDTH), y: clamp(known.y, MEET_Y, 150) };
      }
      const key = `${view.points.p1}-${view.points.p2}-${view.rallyHits}`;
      if (key !== planKey) {
        planKey = key;
        plan = pickers[level].pick({ view, ball: meet.ball }, rng, level);
      }
      const n = hitNormal(plan.angle);
      const tangent = { x: -n.y, y: n.x };
      const dx = known.x - view.own.x;
      const dy = known.y - view.own.y;
      if (setting.swing && Math.hypot(dx, dy) <= SWING_RANGE + PLAN_REACH) {
        const speed = Math.min(RACKET_SPEED, plan.push);
        return swingBy(
          view,
          n.x * speed + tangent.x * plan.sweep,
          n.y * speed + tangent.y * plan.sweep,
        );
      }
      return {
        type: "move",
        x: clamp(meet.ball.x - n.x * PLAN_REACH + noise, 0, TABLE_WIDTH),
        y: meet.ball.y - n.y * PLAN_REACH,
      };
    },
  };
};

import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { COURT_L, COURT_W, CRAB_R, CRAB_SPEED, NET_Y, REACH, STEPS_PER_SECOND } from "./constants";
import { type Forecast, forecast, isOutside, launch } from "./flight";
import type { Ball, VolleyAction, VolleyView } from "./types";

export interface VolleyBotLevel {
  /** Steps the bot reads the ball late (0.3 s, 0.18 s, 0.08 s). */
  readonly delay: number;
  /** Tracking noise in units, drawn once for each new ball flight. */
  readonly noise: number;
  /** Chance per ball flight of a misjudgement of 11 to 18 units sideways (a miss). */
  readonly slip: number;
  /** Whether the bot may run through the ball for a deeper return. */
  readonly runs: boolean;
  /** Contact offsets it may use to aim sideways (units). */
  readonly aims: readonly number[];
  /** Weight of landing far from the rival crab. */
  readonly awayWeight: number;
  /** Weight of landing deep in the rival half. */
  readonly depthWeight: number;
}

export const VOLLEY_BOT_LEVELS: LevelTable<VolleyBotLevel> = {
  1: { delay: 18, noise: 8, slip: 0.4, runs: false, aims: [0], awayWeight: 0, depthWeight: 0 },
  2: {
    delay: 11,
    noise: 4,
    slip: 0.16,
    runs: true,
    aims: [-5, 0, 5],
    awayWeight: 0.15,
    depthWeight: 0.1,
  },
  3: {
    delay: 5,
    noise: 1.5,
    slip: 0.05,
    runs: true,
    aims: [-8, -4, 0, 4, 8],
    awayWeight: 0.3,
    depthWeight: 0.25,
  },
};

/** Noise on the scorer itself: easy plays almost any candidate, hard nearly the best. */
const PICK_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0.6, random: 0.1 },
  2: { noise: 0.2, random: 0.02 },
  3: { noise: 0.03, random: 0 },
};

/** One way to meet the ball: stand and wait for it, or run through it, with a contact offset. */
interface Plan {
  readonly run: boolean;
  readonly x: number;
  readonly y: number;
}

interface Situation {
  readonly view: VolleyView;
  readonly level: VolleyBotLevel;
  readonly ball: Ball;
  readonly contactTick: number;
  readonly noiseX: number;
  readonly noiseY: number;
}

/** A central spot, a little behind the middle of the half. */
export const HOME = { x: COURT_W / 2, y: (NET_Y + COURT_L) / 2 + 6 };
/** The ball must be met this deep before running through it, or the return flies out. */
export const RUN_FROM_Y = 150;
const CONTACT_Z = 13.5;

const clampPlan = (x: number, y: number): { x: number; y: number } => ({
  x: Math.min(COURT_W - CRAB_R, Math.max(CRAB_R, x)),
  y: Math.min(COURT_L - CRAB_R, Math.max(NET_Y + CRAB_R, y)),
});

/** Where the ball would go after this plan's hit, flown with the core's own step. */
const returnOf = (ball: Ball, plan: Plan, contact: { x: number; y: number }): Forecast => {
  const atContact: Ball = { ...ball, x: contact.x, y: contact.y, z: CONTACT_Z, vz: -1 };
  return forecast(launch(atContact, plan.x, plan.run ? 1 : 0, -1));
};

const scorePlan = (s: Situation, plan: Plan, contact: { x: number; y: number }): number => {
  const me = s.view.crabs[s.view.you];
  const rival = s.view.crabs[s.view.you === "p1" ? "p2" : "p1"];
  const back = returnOf(s.ball, plan, contact);
  const { x, y } = back.landing;
  if (back.net || isOutside(x, y) || y >= NET_Y) return -100;
  const stepsLeft = Math.max(0, s.contactTick - s.view.tick);
  const gap = Math.hypot(plan.x - me.x, plan.y - me.y) - REACH;
  const late = Math.max(0, gap - (CRAB_SPEED * stepsLeft) / STEPS_PER_SECOND);
  const depth = (NET_Y - y) / NET_Y;
  return (
    50 - 2 * late + s.level.awayWeight * Math.abs(x - rival.x) + s.level.depthWeight * 100 * depth
  );
};

const plansFor = (s: Situation, contact: { x: number; y: number }): readonly Plan[] => {
  const styles = s.level.runs && contact.y >= RUN_FROM_Y ? [false, true] : [false];
  const plans: Plan[] = [];
  for (const run of styles) {
    for (const aim of s.level.aims) {
      plans.push({ run, ...clampPlan(contact.x - aim + s.noiseX, contact.y + s.noiseY) });
    }
  }
  return plans;
};

interface Seen {
  readonly tick: number;
  readonly ball: Ball;
  readonly points: string;
}

interface Memo {
  readonly key: string;
  readonly plan: Plan | null;
  readonly contactTick: number;
}

/**
 * Bot class M: a heuristic planner. It reads the ball a few steps late, flies it forward with the
 * core's own `forecast`, and lets the heuristic scorer choose between standing and running through
 * the ball and between contact offsets (aiming away from the rival, deep when it can). It sends
 * `move` and `release` under the same speed cap as a player and reads only its own view.
 */
export const createVolleyBot = (
  levels: LevelTable<VolleyBotLevel> = VOLLEY_BOT_LEVELS,
): Bot<VolleyView, VolleyAction | null> => {
  const scorer = createHeuristicBot<Situation & { contact: { x: number; y: number } }, Plan>(
    {
      candidates: (s) => plansFor(s, s.contact),
      score: (s, plan) => scorePlan(s, plan, s.contact),
    },
    PICK_LEVELS,
  );
  let history: Seen[] = [];
  let memo: Memo | null = null;
  let noise = { key: "", x: 0, y: 0 };
  let lastSent = "";

  const send = (action: VolleyAction): VolleyAction | null => {
    const key =
      action.type === "release" ? "release" : `${action.x.toFixed(1)},${action.y.toFixed(1)}`;
    if (key === lastSent) return null;
    lastSent = key;
    return action;
  };

  const plan = (view: VolleyView, rng: Rng, level: BotLevel, seen: Seen): Memo => {
    const setting = levels[level];
    const key = `${seen.points}|${seen.ball.touches}`;
    if (memo !== null && memo.key === key) return memo;
    if (noise.key !== key) {
      const miss = rng.chance(setting.slip) ? rng.float(11, 18) * (rng.chance(0.5) ? 1 : -1) : 0;
      noise = {
        key,
        x: rng.float(-setting.noise, setting.noise) + miss,
        y: rng.float(-setting.noise, setting.noise),
      };
    }
    const ahead = forecast(seen.ball);
    const ignore =
      seen.ball.lastHitter === view.you || ahead.net || isOutside(ahead.landing.x, ahead.landing.y);
    if (ignore || ahead.landing.y < NET_Y) return { key, plan: null, contactTick: 0 };
    const contact = ahead.contact ?? ahead.landing;
    const situation = {
      view,
      level: setting,
      ball: seen.ball,
      contactTick: seen.tick + contact.t,
      noiseX: noise.x,
      noiseY: noise.y,
      contact,
    };
    return { key, plan: scorer.pick(situation, rng, level), contactTick: situation.contactTick };
  };

  return {
    reset() {
      history = [];
      memo = null;
      noise = { key: "", x: 0, y: 0 };
      lastSent = "";
    },
    pick(view: VolleyView, rng: Rng, level: BotLevel): VolleyAction | null {
      if (view.over) return null;
      const setting = levels[level];
      history.push({
        tick: view.tick,
        ball: view.ball,
        points: `${view.points.p1}-${view.points.p2}`,
      });
      if (history.length > setting.delay + 1) history.shift();
      const seen = history[0] as Seen;
      const me = view.crabs[view.you];
      const serving = view.phase === "rally" && view.ball.lastHitter === null;
      if (serving && view.server === view.you) return send({ type: "release" });
      if (view.phase === "pause" || serving || seen.ball.lastHitter === null) {
        return send({ type: "move", ...HOME });
      }
      memo = plan(view, rng, level, seen);
      if (memo.plan === null) return send({ type: "move", ...HOME });
      const target = memo.plan;
      if (target.run) {
        const distance = Math.hypot(target.x - me.x, target.y - me.y);
        const start = memo.contactTick - ((distance - 5) / CRAB_SPEED) * STEPS_PER_SECOND;
        if (view.tick < start) return me.speed > 0 ? send({ type: "release" }) : null;
      }
      return send({ type: "move", x: target.x, y: target.y });
    },
  };
};

import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { Point } from "../../input/geometry";
import { clamp, degToRad } from "../../kits/aim/aim";
import { bell, type Planned } from "./bot-plan";
import { planSide } from "./bot-side";
import { planTop } from "./bot-top";
import { CHARGE_TICKS, MIN_HOLD_TICKS } from "./constants";
import { aimFor, chargeAt } from "./shot";
import type { PuttAction, PuttConfig, PuttView, Shot } from "./types";

/** How a bot level plays: its aim error, how long it thinks, whether it learns from a miss. */
export interface PuttBotLevel {
  /** Angle error, degrees. */
  readonly angleDeg: number;
  /** Power error as a fraction of full power (pull input). */
  readonly power: number;
  /** Release timing error, steps (angle-power input). */
  readonly holdTicks: number;
  /** Steps before the bot starts to aim. */
  readonly think: number;
  /** Shifts its target by the last miss (side plane). */
  readonly learn: boolean;
}

/** Putt Shot and Power Kick Golf: about 7, 3.5 and 1.5 degrees; 0.5 s is 30 steps. */
export const SIDE_BOT_LEVELS: LevelTable<PuttBotLevel> = {
  1: { angleDeg: 7, power: 0.14, holdTicks: 7, think: 72, learn: false },
  2: { angleDeg: 3.5, power: 0.07, holdTicks: 4, think: 48, learn: false },
  3: { angleDeg: 1.5, power: 0.03, holdTicks: 2, think: 30, learn: true },
};

/** Mini Golf: about 9, 4 and 1.5 degrees and 15%, 7% and 3% power. */
export const TOP_BOT_LEVELS: LevelTable<PuttBotLevel> = {
  1: { angleDeg: 9, power: 0.15, holdTicks: 0, think: 72, learn: false },
  2: { angleDeg: 4, power: 0.07, holdTicks: 0, think: 48, learn: false },
  3: { angleDeg: 1.5, power: 0.03, holdTicks: 0, think: 30, learn: false },
};

/** A bell-shaped draw reaches about this share of a level's stated error at its edge. */
const SPREAD = 1.5;
const MIN_PULL_POWER = 0.15;
/** The hard bot moves its target this share of its last miss, at most this far (units). */
const LEARN_SHARE = 0.6;
const LEARN_MAX = 12;

const planKey = (view: PuttView): string => `${view.holeNo}:${view.used[view.you]}`;

interface Plan {
  readonly key: string;
  /** The shot the bot will really make: the plan blurred by its error. */
  readonly shot: Shot;
  readonly aimAt: number;
  readonly held: number;
  holdAt: number | null;
}

interface Memory {
  holeNo: number;
  shift: number;
  predicted: Point | null;
}

const blurShot = (config: PuttConfig, planned: Shot, setting: PuttBotLevel, rng: Rng): Shot => {
  const limits = config.angleLimits;
  const angle = planned.angle + bell(rng) * degToRad(setting.angleDeg) * SPREAD;
  return {
    angle: limits === null ? angle : clamp(angle, degToRad(limits.min), degToRad(limits.max)),
    power: clamp(planned.power + bell(rng) * setting.power * SPREAD, MIN_PULL_POWER, 1),
  };
};

/**
 * The bot of every putt-family game. It rates candidate shots with the core's own flight, blurs
 * the best one by its level's error and then plays it through the same actions a finger makes:
 * `aim` then `release` for a pull, `aim`, `hold`, `release` (timed on the charge meter) for a kick.
 * Make one per seat: it remembers its plan.
 */
export const createPuttBot = (
  config: PuttConfig,
  levels: LevelTable<PuttBotLevel> = config.plane === "side" ? SIDE_BOT_LEVELS : TOP_BOT_LEVELS,
): Bot<PuttView, PuttAction | null> => {
  let plan: Plan | null = null;
  let memory: Memory = { holeNo: 0, shift: 0, predicted: null };

  const learn = (view: PuttView, setting: PuttBotLevel): number => {
    const own = view.lastOwn;
    if (memory.holeNo !== view.holeNo) return 0;
    if (!setting.learn || memory.predicted === null || own === null || own.end !== "rest") {
      return memory.shift;
    }
    return clamp(LEARN_SHARE * (memory.predicted.x - own.to.x), -LEARN_MAX, LEARN_MAX);
  };

  const makePlan = (view: PuttView, rng: Rng, level: BotLevel): Plan => {
    const setting = levels[level];
    const shift = learn(view, setting);
    const aimAt = view.tick + setting.think;
    const planned: Planned =
      config.plane === "side"
        ? planSide(config, view, rng, level, shift)
        : planTop(config, view, rng, level, aimAt + 1);
    memory = { holeNo: view.holeNo, shift, predicted: planned.predicted };
    const blurred = blurShot(config, planned.shot, setting, rng);
    if (config.input === "pull") {
      return { key: planKey(view), shot: blurred, aimAt, held: 0, holdAt: null };
    }
    const wanted = Math.round(planned.shot.power * CHARGE_TICKS);
    const held = Math.max(
      MIN_HOLD_TICKS,
      wanted + Math.round(bell(rng) * setting.holdTicks * SPREAD),
    );
    return {
      key: planKey(view),
      shot: { angle: blurred.angle, power: chargeAt(held) },
      aimAt,
      held,
      holdAt: null,
    };
  };

  return {
    pick(view, rng, level) {
      if (!view.yourTurn) return null;
      if (plan === null || plan.key !== planKey(view)) plan = makePlan(view, rng, level);
      if (view.pull === null) {
        return view.tick < plan.aimAt ? null : { type: "aim", ...aimFor(config, plan.shot) };
      }
      if (config.input === "pull") return { type: "release" };
      if (!view.holding) {
        plan.holdAt = view.tick;
        return { type: "hold" };
      }
      return view.tick >= (plan.holdAt ?? view.tick) + plan.held ? { type: "release" } : null;
    },
    reset() {
      plan = null;
      memory = { holeNo: 0, shift: 0, predicted: null };
    },
  };
};

import type { Rng } from "@web-games/kit";
import { createHeuristicBot } from "../../bot/heuristic";
import type { Bot, BotLevel } from "../../bot/types";
import { CAR_LEVELS, CAR_SCORING, PLANS, type Plan, rollout } from "./plan";
import type { CarAction, CarClashView } from "./types";

/** The newest view that is at least `delay` steps old; the oldest one when none is. */
export const delayedView = (
  history: readonly CarClashView[],
  now: number,
  delay: number,
): CarClashView => {
  let chosen = history[0] as CarClashView;
  for (const view of history) if (view.tick <= now - delay) chosen = view;
  return chosen;
};

/** How far apart (own frame, along x) the easy bot jumps at the rival. */
const EASY_JUMP_RANGE = 26;
/** The easy bot jumps when it is at the foot of the plank, between these two x values (own frame). */
const PLANK_FOOT_FROM = 34;
const PLANK_FOOT_TO = 42;
/** How likely the easy bot is to flip after a jump. */
const EASY_FLIP_CHANCE = 0.15;
const EASY_FLIP_AFTER = 12;

interface Queued {
  readonly at: number;
  readonly action: CarAction;
}

/**
 * Heuristic planner for Car Clash (bot class M). It sees the rival and the plank a few steps late,
 * plays a handful of short scripts (hold drive or not, tap jump now or later, flip after) on the
 * core's own rules and keeps the one whose end looks best. It acts only through `drive` and
 * `jump`, with the same ground-contact rule. The easy level has no look-ahead: it drives at the
 * rival and jumps when close. It keeps a short history, so each seat needs its own instance; the
 * runner resets it every round.
 */
export const createCarBot = (): Bot<CarClashView, CarAction | null> => {
  let history: CarClashView[] = [];
  let queue: Queued[] = [];
  let holding = false;
  let current: BotLevel = 2;
  const chooser = createHeuristicBot<CarClashView, Plan>(
    {
      candidates: () => PLANS.slice(0, CAR_LEVELS[current].plans),
      score: (view, plan) => rollout(view, plan, CAR_LEVELS[current]),
    },
    CAR_SCORING,
  );

  const easyPlan = (view: CarClashView): Plan => {
    const gap = view.rival.x - view.own.x;
    const atFoot = view.own.x >= PLANK_FOOT_FROM && view.own.x <= PLANK_FOOT_TO;
    const close = (atFoot || (gap > 0 && gap < EASY_JUMP_RANGE)) && view.own.grounded;
    return { drive: true, taps: close ? [0] : [] };
  };

  return {
    reset() {
      history = [];
      queue = [];
      holding = false;
    },
    pick(view: CarClashView, rng: Rng, level: BotLevel): CarAction | null {
      const setting = CAR_LEVELS[level];
      history.push(view);
      history = history.filter((old) => old.tick > view.tick - setting.delay - 2);
      if (view.ended || view.frozen) {
        queue = [];
        return null;
      }
      const due = queue.findIndex((entry) => entry.at <= view.tick);
      if (due >= 0) return (queue.splice(due, 1)[0] as Queued).action;
      if (view.tick % setting.period !== 0) return null;
      // The bot always knows its own car; only the rival and the plank arrive late.
      const late = delayedView(history, view.tick, setting.delay);
      const seen = { ...late, own: view.own };
      current = level;
      const plan = setting.horizon === 0 ? easyPlan(seen) : chooser.pick(seen, rng, level);
      const wait = Math.round(rng.float(0, 1) * setting.error);
      const flips =
        setting.horizon === 0 && plan.taps.length > 0 && rng.chance(EASY_FLIP_CHANCE)
          ? [EASY_FLIP_AFTER]
          : [];
      for (const tap of plan.taps.slice(0, 1)) {
        if (tap === 0) {
          queue.push({
            at: view.tick + wait,
            action: { type: "jump", seat: view.you },
          });
          for (const after of flips) {
            queue.push({
              at: view.tick + wait + after,
              action: { type: "jump", seat: view.you },
            });
          }
        }
      }
      if (plan.drive !== holding) {
        holding = plan.drive;
        return { type: "drive", seat: view.you, on: plan.drive };
      }
      return null;
    },
  };
};

import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { PADDLE_MAX_X, PADDLE_MIN_X } from "./constants";
import { type FlightMemo, NOISE_PERIOD, RALLY_LEVELS, targetCentre } from "./plan";
import type { RallyAction, RallyView } from "./types";

/** The newest view that is at least `delay` steps old; the oldest one when none is. */
export const delayedView = (
  history: readonly RallyView[],
  now: number,
  delay: number,
): RallyView => {
  let chosen = history[0] as RallyView;
  for (const view of history) if (view.tick <= now - delay) chosen = view;
  return chosen;
};

/**
 * Heuristic planner for Brick Rally (bot class M). It runs the core's ball-flight function on the
 * balls it saw a few steps ago (never fewer than 8), picks the ball to meet, and slides its finger
 * to where the paddle should be, sending the same `move` input a finger makes. The paddle keeps its
 * own speed cap. It remembers a short history, so each seat needs its own instance; the runner
 * resets it every round.
 */
export const createRallyBot = (): Bot<RallyView, RallyAction | null> => {
  let history: RallyView[] = [];
  let sent: number | null = null;
  let noise = 0;
  let noiseAt = -NOISE_PERIOD;
  let memo: FlightMemo = new Map();
  return {
    reset() {
      history = [];
      sent = null;
      noiseAt = -NOISE_PERIOD;
      memo = new Map();
    },
    pick(view: RallyView, rng: Rng, level: BotLevel): RallyAction | null {
      const setting = RALLY_LEVELS[level];
      history.push(view);
      history = history.filter((seen) => seen.tick > view.tick - setting.delay - 2);
      if (view.ended || view.tick % setting.period !== 0) return null;
      if (view.tick - noiseAt >= NOISE_PERIOD) {
        noiseAt = view.tick;
        noise = rng.float(-setting.error, setting.error);
      }
      const seen = delayedView(history, view.tick, setting.delay);
      // The bot always knows where its own paddle is; only the balls and bricks arrive late.
      const x = Math.min(
        PADDLE_MAX_X,
        Math.max(
          PADDLE_MIN_X,
          targetCentre({ ...seen, own: view.own, rival: view.rival }, level, memo) + noise,
        ),
      );
      if (sent !== null && Math.abs(sent - x) < 0.75) return null;
      sent = x;
      return { type: "move", x };
    },
  };
};

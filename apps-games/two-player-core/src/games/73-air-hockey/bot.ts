import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { PADDLE_SPEED } from "./constants";
import { HOCKEY_LEVELS } from "./plan";
import { clampOwn, decide, estimate } from "./tactics";
import type { HockeyAction, HockeyView, Mover, Point } from "./types";

/** Steps between fresh bursts of tracking noise, so the error wanders rather than buzzes. */
const NOISE_PERIOD = 12;

export interface Reading {
  readonly tick: number;
  readonly puck: Mover;
}

/** The newest reading that is at least `delay` steps old; the oldest one when none is. */
export const delayedReading = (
  readings: readonly Reading[],
  now: number,
  delay: number,
): Reading => {
  let chosen = readings[0] as Reading;
  for (const reading of readings) if (reading.tick <= now - delay) chosen = reading;
  return chosen;
};

/**
 * Heuristic planner for air hockey. It reads only its view (puck and both paddles in its own
 * frame), sees the puck a few steps late, never moves faster than the cap and always acts through
 * `move`, the same input a finger makes. It remembers a short buffer of readings, so each seat
 * needs its own instance; the runner resets it every round.
 */
export const createAirHockeyBot = (): Bot<HockeyView, HockeyAction | null> => {
  let readings: Reading[] = [];
  let noiseAt = -NOISE_PERIOD;
  let noise: Point = { x: 0, y: 0 };
  let jitter = 0;
  let slip = 0;
  let wasToward = false;
  return {
    reset() {
      readings = [];
      noiseAt = -NOISE_PERIOD;
      slip = 0;
      wasToward = false;
    },
    pick(view: HockeyView, rng: Rng, level: BotLevel): HockeyAction {
      const setting = HOCKEY_LEVELS[level];
      readings.push({ tick: view.tick, puck: view.puck });
      readings = readings.filter((reading) => reading.tick > view.tick - setting.delay - 2);
      if (view.tick - noiseAt >= NOISE_PERIOD) {
        noiseAt = view.tick;
        noise = {
          x: rng.float(-setting.noise, setting.noise),
          y: rng.float(-setting.noise, setting.noise) / 2,
        };
        jitter = rng.float(-20, 20);
      }
      const late = delayedReading(readings, view.tick, setting.delay);
      const seen = estimate(late.puck, view.tick - late.tick);
      const toward = seen.vy > 3;
      if (toward && !wasToward) {
        // A new shot is coming: sometimes the bot misreads where it will land.
        slip = rng.chance(setting.lapse) ? (rng.chance(0.5) ? 1 : -1) * rng.float(12, 26) : 0;
      }
      wasToward = toward;
      const goal = decide(view, seen, setting, jitter, slip);
      const aim = clampOwn({ x: goal.x + noise.x, y: goal.y + noise.y });
      const reach = (setting.speed * PADDLE_SPEED) / 60;
      const dx = aim.x - view.own.x;
      const dy = aim.y - view.own.y;
      const distance = Math.hypot(dx, dy);
      const scale = distance > reach ? reach / distance : 1;
      const step = clampOwn({ x: view.own.x + dx * scale, y: view.own.y + dy * scale });
      return { type: "move", x: step.x, y: step.y };
    },
  };
};

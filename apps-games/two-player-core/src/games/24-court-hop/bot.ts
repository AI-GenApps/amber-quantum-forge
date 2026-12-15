import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import { airFor, travelsToward } from "./flight";
import { advanceBy, aimOffset, COURT_LEVELS, centreFor, predictArrival } from "./plan";
import { canJump } from "./rules";
import type { Ball, CourtView, JumpAction } from "./types";

interface Reading {
  readonly tick: number;
  readonly ball: Ball;
}

interface Plan {
  readonly offset: number;
  readonly error: number;
  readonly lapse: boolean;
}

const JUMP: JumpAction = { type: "jump" };

/** The newest reading at least `delay` steps old, else the oldest one. */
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
 * Heuristic planner for Court Hop. It sees the ball a few steps late, runs the core's own ball
 * flight forward to find the height at its racket, then taps so the racket meets that height at the
 * chosen contact offset. It acts only through `jump`, and only when a player could (on the ground,
 * not recovering). Each seat needs its own instance; the runner resets it every round.
 */
export const createCourtBot = (): Bot<CourtView, JumpAction | null> => {
  let readings: Reading[] = [];
  let wasToward = false;
  let plan: Plan | null = null;
  const forget = (): void => {
    readings = [];
    wasToward = false;
    plan = null;
  };
  return {
    reset: forget,
    pick(view: CourtView, rng: Rng, level: BotLevel): JumpAction | null {
      if (view.phase === "serve") {
        forget();
        return null;
      }
      const setting = COURT_LEVELS[level];
      readings.push({ tick: view.tick, ball: view.ball });
      readings = readings.filter((reading) => reading.tick > view.tick - setting.delay - 2);
      const late = delayedReading(readings, view.tick, setting.delay);
      const seen = advanceBy(late.ball, view.tick - late.tick);
      const toward = travelsToward(seen, view.you);
      const arrival = toward ? predictArrival(seen, view.you) : null;
      if (toward && !wasToward) {
        plan = {
          offset: aimOffset(view, arrival, level, rng),
          error: Math.round(rng.float(-setting.error, setting.error)),
          lapse: rng.chance(setting.lapse),
        };
      }
      wasToward = toward;
      if (!toward || plan === null || plan.lapse || arrival === null) return null;
      if (!canJump(view.jumps[view.you])) return null;
      const air = airFor(centreFor(arrival.y, plan.offset));
      if (air === 0) return null;
      return arrival.steps + 1 - air + plan.error <= 0 ? JUMP : null;
    },
  };
};

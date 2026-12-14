import type { Rng } from "@web-games/kit";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { MAX_ANGLE, SWEEP, TICKS_PER_SECOND } from "./gauge";
import type { HammerAction, HammerView } from "./types";

export interface HammerBotLevel {
  /** Standard deviation of the stop time around the ideal moment, in seconds. */
  readonly sdSeconds: number;
  /** Chance of a late panic tap on a swing. */
  readonly panic: number;
}

/** Seconds of extra delay on a panic tap. */
export const PANIC_DELAY_SECONDS = 0.3;

export const HAMMER_BOT_LEVELS: LevelTable<HammerBotLevel> = {
  1: { sdSeconds: 0.09, panic: 0.1 },
  2: { sdSeconds: 0.05, panic: 0.03 },
  3: { sdSeconds: 0.025, panic: 0 },
};

/** Normal random number from two uniform draws (Box-Muller). */
const gauss = (rng: Rng): number =>
  Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

/** Steps until the needle next passes straight up, given its angle and direction (+1 or -1). */
export const ticksToCentre = (angle: number, direction: number, speed: number): number => {
  const movingToCentre = angle * direction < 0;
  const distance = movingToCentre ? Math.abs(angle) : MAX_ANGLE - Math.abs(angle) + MAX_ANGLE;
  return (distance * TICKS_PER_SECOND) / speed;
};

/**
 * Scripted reactor (class E) for the strength gauge. Per swing it watches its own needle for a step
 * to learn the direction, plans the stop for the centre line with a level-dependent timing error
 * (and sometimes a late panic), never earlier than the 8-step floor, then taps once through the
 * normal `tap` action. It reads only its own view, so the rival's hit stays hidden. Make one per seat.
 */
export const createHammerBot = (
  levels: LevelTable<HammerBotLevel> = HAMMER_BOT_LEVELS,
): Bot<HammerView, HammerAction | null> => {
  let swing = 0;
  let seenAt = 0;
  let seenAngle = 0;
  let fireAt: number | null = null;
  return {
    reset() {
      swing = 0;
      fireAt = null;
    },
    pick(view: HammerView, rng: Rng, level: BotLevel): HammerAction | null {
      if (view.phase !== "swinging" || view.struck) return null;
      if (view.swing !== swing) {
        swing = view.swing;
        seenAt = view.tick;
        seenAngle = view.angle;
        fireAt = null;
        return null;
      }
      if (fireAt === null) {
        const delta = view.angle - seenAngle;
        if (view.tick === seenAt || delta === 0) return null;
        const setting = levels[level];
        const half = (SWEEP * TICKS_PER_SECOND) / view.speed;
        let at =
          view.tick +
          ticksToCentre(view.angle, Math.sign(delta), view.speed) +
          gauss(rng) * setting.sdSeconds * TICKS_PER_SECOND;
        if (rng.chance(setting.panic)) at += PANIC_DELAY_SECONDS * TICKS_PER_SECOND;
        while (at < seenAt + MIN_REACTION_TICKS) at += half;
        fireAt = Math.round(at);
      }
      return view.tick >= fireAt ? { type: "tap" } : null;
    },
  };
};

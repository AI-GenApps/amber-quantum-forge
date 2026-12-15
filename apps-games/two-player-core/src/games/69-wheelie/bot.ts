import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { LIFT_ANGLE, STEPS_PER_SECOND } from "./constants";
import type { WheelieAction, WheelieView } from "./types";

export interface WheelieBotLevel {
  /** Steps between what the bike does and what the bot reacts to (its reaction time). */
  readonly delay: number;
  /** Throttle below this angle once the wheel is up. */
  readonly low: number;
  /** Brake above this angle once the wheel is up. */
  readonly high: number;
  /** Steps ahead it predicts the angle from the pitch speed (0 = reads the angle as is). */
  readonly lookAhead: number;
  /** Chance each second that it presses the wrong pedal for `WRONG_STEPS`. */
  readonly wrongPerSecond: number;
}

/**
 * Easy: 0.35 s late (21 steps), wide band, a slip about every 4 s. Medium: 17 steps (0.28 s, tuned
 * from the planned 0.2 s so the medians land in range), narrower band. Hard: the 8-step floor, a
 * prediction 9 steps ahead and a rare slip (0.15 a second; its tight band makes most slips harmless),
 * so two hard bots do not draw every match at the 20 s cap (B05-14). Measured over 150 seeded runs
 * alone on the road: easy median about 7 s, medium about 15 s, hard at or near the 20 s cap.
 */
export const WHEELIE_BOT_LEVELS: LevelTable<WheelieBotLevel> = {
  1: { delay: 21, low: 35, high: 55, lookAhead: 0, wrongPerSecond: 0.25 },
  2: { delay: 17, low: 40, high: 50, lookAhead: 0, wrongPerSecond: 0.1 },
  3: { delay: 8, low: 43, high: 47, lookAhead: 9, wrongPerSecond: 0.15 },
};

/** A wrong-pedal slip lasts 0.3 s. */
export const WRONG_STEPS = 18;

interface Reading {
  readonly a: number;
  readonly w: number;
}

type Pedals = Pick<WheelieAction, "throttle" | "brake">;

/** What the bot wants pedals to be: throttle to lift, then hold the angle between `low` and `high`. */
const pedalsFor = (reading: Reading, flat: boolean, level: WheelieBotLevel): Pedals => {
  if (flat) return { throttle: true, brake: false };
  const angle = reading.a + (reading.w * level.lookAhead) / STEPS_PER_SECOND;
  return { throttle: angle < level.low, brake: angle > level.high };
};

/**
 * Bot class E: a scripted balancer. It reads its own bike through a reaction delay (it sees the
 * angle from `delay` steps ago, so it acts on old news), then presses the same two pedals a player
 * has, with an occasional slip onto the wrong pedal at the lower levels. It never sees the other
 * bike's controls. Make one per seat; the runner calls `reset` at the start of every round.
 */
export const createWheelieBot = (
  levels: LevelTable<WheelieBotLevel> = WHEELIE_BOT_LEVELS,
): Bot<WheelieView, WheelieAction | null> => {
  let readings: Reading[] = [];
  let wrongUntil = -1;
  return {
    reset() {
      readings = [];
      wrongUntil = -1;
    },
    pick(view: WheelieView, rng: Rng, level: BotLevel): WheelieAction | null {
      const me = view.bikes[view.you];
      if (view.over || me.done) return null;
      const setting = levels[level];
      readings.push({ a: me.a, w: me.w });
      if (readings.length > setting.delay + 1) readings.shift();
      const seen = readings[0] ?? { a: me.a, w: me.w };
      const wanted = pedalsFor(seen, me.phase === "flat" && seen.a < LIFT_ANGLE, setting);
      if (view.tick >= wrongUntil && rng.chance(setting.wrongPerSecond / STEPS_PER_SECOND)) {
        wrongUntil = view.tick + WRONG_STEPS;
      }
      const slip = view.tick < wrongUntil;
      const pedals = slip ? { throttle: wanted.brake, brake: wanted.throttle } : wanted;
      if (pedals.throttle === me.throttle && pedals.brake === me.brake) return null;
      return { type: "hold", throttle: pedals.throttle, brake: pedals.brake };
    },
  };
};

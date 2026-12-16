import type { Rng } from "@web-games/kit";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { driftX, ringX } from "./ring";
import {
  BALL_RADIUS,
  COURT_H,
  FLAP_SPEED,
  type FlapAction,
  GRAVITY,
  type HoopView,
  STEPS_PER_SECOND,
  SWAY_FROM,
} from "./types";

/** How one level plays. Distances are points, times fixed steps (60 a second). */
export interface HoopLevel {
  /** The hover height above the ring is off by up to this much, resampled after each flap. */
  readonly heightError: number;
  /** The ball is let fall when it is within this many points of the ring across. */
  readonly alignWindow: number;
  /** Hard predicts the drift to the ring plane instead of reading the current offset. */
  readonly predict: boolean;
  /** Seconds of sideways drift the lower levels add to the offset they read (a rough lead). */
  readonly lead: number;
  /** Share of flaps that come late. */
  readonly mistime: number;
  /** Steps before a new ring is acted on. */
  readonly reaction: number;
}

/** The medium bot reads where the ball will be a third of a second ahead. */
const LEAD_MEDIUM = 0.35;

export const LEVELS: LevelTable<HoopLevel> = {
  1: {
    heightError: 40,
    alignWindow: 50,
    predict: false,
    lead: 0,
    mistime: 0.15,
    reaction: Math.max(MIN_REACTION_TICKS, 48),
  },
  2: {
    heightError: 20,
    alignWindow: 30,
    predict: false,
    lead: LEAD_MEDIUM,
    mistime: 0.05,
    reaction: Math.max(MIN_REACTION_TICKS, 24),
  },
  3: {
    heightError: 8,
    alignWindow: 28,
    predict: true,
    lead: 0,
    mistime: 0.01,
    reaction: Math.max(MIN_REACTION_TICKS, 12),
  },
};

/** The bot hovers this far above the ring plane, and at this height while no ring is up. */
export const HOVER_GAP = 50;
export const IDLE_HOVER = COURT_H * 0.3;
const MIN_HOVER = 40;
/** Below the hover line by more than this, the bot climbs with quick repeated flaps. */
const FAR_BELOW = 80;
/** A planned flap is only worth it when the ball is not already rising hard. */
const PLAN_MIN_SPEED = -200;
/** A late flap waits this many steps. */
const LATE_MIN = 10;
const LATE_MAX = 24;

/** Seconds for a ball at height `y` with vertical speed `vy` to fall to the plane `planeY`. */
export const fallTime = (y: number, vy: number, planeY: number): number =>
  (-vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, planeY - y))) / GRAVITY;

/**
 * Bot class E: a scripted flapper. It hovers above the ring with flaps and stops flapping when the
 * ball is lined up with the ring, so it falls through; it only sends the same `flap` a player
 * does. The schedule lives in a closure, so each seat needs its own instance; the runner calls
 * `reset` at the start of every round.
 */
export const createHoopBot = (): Bot<HoopView, FlapAction | null> => {
  let ringKey = -1;
  let seenAt = 0;
  let error = 0;
  let flapAt: number | null = null;
  let dropping = false;
  const reset = (): void => {
    ringKey = -1;
    seenAt = 0;
    error = 0;
    flapAt = null;
    dropping = false;
  };
  /** Whether a ball with vertical speed `vy` would drop through the ring, by the level's reading. */
  const aligned = (view: HoopView, setting: HoopLevel, vy: number = view.ball.vy): boolean => {
    const { ball, ring } = view;
    if (!setting.predict) {
      return Math.abs(ball.x + ball.vx * setting.lead - ring.x) <= setting.alignWindow;
    }
    // A climb that would hit the ceiling cannot be predicted by the free flight maths.
    if (vy < 0 && ball.y - (vy * vy) / (2 * GRAVITY) < BALL_RADIUS) return false;
    const seconds = fallTime(ball.y, vy, ring.y);
    const age = ring.age + Math.round(seconds * STEPS_PER_SECOND);
    const ringAt = ringX(ring.baseX, age, ring.swaying ? SWAY_FROM : 0);
    return Math.abs(driftX(ball.x, ball.vx, seconds) - ringAt) <= setting.alignWindow;
  };
  return {
    reset,
    pick(view: HoopView, rng: Rng, level: BotLevel): FlapAction | null {
      if (view.winner !== null) return null;
      const setting = LEVELS[level];
      const key = view.baskets[view.you];
      if (key !== ringKey) {
        ringKey = key;
        seenAt = view.tick;
        error = rng.float(-setting.heightError, setting.heightError);
        flapAt = null;
        dropping = false;
      }
      const { ball, ring } = view;
      const targeting = ring.active && view.tick - seenAt >= setting.reaction;
      const hover = targeting ? Math.max(MIN_HOVER, ring.y - HOVER_GAP + error) : IDLE_HOVER;
      // Once the ball is let fall it is left alone until it passes the ring plane.
      dropping = targeting && ball.y < ring.y && (dropping || aligned(view, setting));
      // The hard bot also plans: a flap now that lands the fall in the ring is taken, then left alone.
      const planned =
        !dropping &&
        setting.predict &&
        targeting &&
        ball.y < ring.y &&
        ball.vy > PLAN_MIN_SPEED &&
        aligned(view, setting, FLAP_SPEED);
      if (planned) {
        dropping = true;
        flapAt = null;
        return { type: "flap" };
      }
      const farBelow = ball.y - hover > FAR_BELOW;
      const rising = ball.vy < (farBelow ? -250 : -40);
      if (dropping || ball.y <= hover || rising) {
        flapAt = null;
        return null;
      }
      if (flapAt === null) {
        flapAt = view.tick + (rng.chance(setting.mistime) ? rng.range(LATE_MIN, LATE_MAX) : 0);
      }
      if (view.tick < flapAt) return null;
      flapAt = null;
      error = rng.float(-setting.heightError, setting.heightError);
      return { type: "flap" };
    },
  };
};

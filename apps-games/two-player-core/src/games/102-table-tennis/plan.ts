import type { LevelTable } from "../../bot/types";
import { BALL_RADIUS, RACKET_RADIUS, RACKET_SPEED, TABLE_WIDTH } from "./constants";
import { endCrossing, returnSpeed, spinFromSwing } from "./flight";
import type { Ball, TennisView } from "./types";

/** How a bot plays one level. Times are fixed steps; distances are units. */
export interface TennisLevel {
  /** The bot learns about a change of the ball's path this many steps late. */
  readonly delay: number;
  /** Its aim is off by up to this much sideways. */
  readonly error: number;
  /** Whether it swings through the ball (pop and spin) or just meets it. */
  readonly swing: boolean;
  /** Sideways swing speed at contact; gives a spin of about speed times the spin gain. */
  readonly lateral: number;
  /** Whether it also picks slow returns to mistime the rival, and likes shots that stay just in. */
  readonly cunning: boolean;
}

export const TENNIS_LEVELS: LevelTable<TennisLevel> = {
  1: { delay: 21, error: 10, swing: false, lateral: 0, cunning: false },
  2: { delay: 12, error: 4, swing: true, lateral: 25, cunning: false },
  3: { delay: 6, error: 1.5, swing: true, lateral: 25, cunning: true },
};

/** A return: the direction the ball should leave in (degrees from straight ahead), and the swing. */
export interface Plan {
  /** Positive turns the return toward the bot's own right. */
  readonly angle: number;
  /** Racket speed along the hit direction, 0 for a plain meeting of the ball. */
  readonly push: number;
  /** Racket speed across it, which spins the ball. */
  readonly sweep: number;
}

const DEGREES = Math.PI / 180;

/** The unit normal of a hit leaving at `angle` (own frame: forward is y decreasing). */
export const hitNormal = (angle: number): { x: number; y: number } => ({
  x: Math.sin(angle * DEGREES),
  y: -Math.cos(angle * DEGREES),
});

/** The ball as it leaves the racket under `plan`, given the ball arriving at the contact point. */
export const afterHit = (arriving: Ball, plan: Plan, rallyHits: number): Ball => {
  const n = hitNormal(plan.angle);
  const speed = returnSpeed(Math.hypot(arriving.vx, arriving.vy), plan.push, rallyHits);
  return {
    x: arriving.x,
    y: arriving.y,
    vx: n.x * speed,
    vy: n.y * speed,
    spin: spinFromSwing(arriving.spin, plan.sweep),
  };
};

const REACH = RACKET_RADIUS + BALL_RADIUS;
const MISS = -1000;

/** How good a return looks: away from the rival's racket, or out of its reach in time. */
export const scorePlan = (
  view: TennisView,
  arriving: Ball,
  plan: Plan,
  level: TennisLevel,
): number => {
  const out = endCrossing(afterHit(arriving, plan, view.rallyHits));
  if (out === null) return MISS;
  const away = Math.abs(out.x - view.rival.x);
  const rivalTime = away / RACKET_SPEED;
  const ballTime = out.steps / 60;
  const beaten = Math.max(-1, Math.min(1, rivalTime - ballTime)) * 30;
  const edge = level.cunning ? Math.min(Math.abs(out.x - TABLE_WIDTH / 2), 44) * 0.1 : 0;
  const inside = out.x < 3 || out.x > TABLE_WIDTH - 3 ? -20 : 0;
  return Math.min(away, 60) + beaten + edge + inside;
};

/** Every plan the bot weighs: a plain return for the easy bot, a fan of angles and swings for the rest. */
export const candidatePlans = (level: TennisLevel): readonly Plan[] => {
  if (!level.swing) return [{ angle: 0, push: 0, sweep: 0 }];
  const plans: Plan[] = [];
  const pushes = level.cunning ? [170, 120] : [120];
  for (const angle of [-30, -20, -10, 0, 10, 20, 30]) {
    for (const sweep of [-level.lateral, 0, level.lateral]) {
      for (const push of pushes) plans.push({ angle, push, sweep });
    }
  }
  return plans;
};

export const PLAN_REACH = REACH;

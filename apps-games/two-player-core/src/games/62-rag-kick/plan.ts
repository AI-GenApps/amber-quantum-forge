import type { Rng } from "@web-games/kit";
import { canHop, contactOf, hitBall, startHop, stepAvatar } from "./avatar";
import { flightPath } from "./ball";
import {
  BALL_BOUNCE,
  BALL_GRAVITY,
  BALL_R,
  FIELD_H,
  FIELD_W,
  ROLL_DECEL,
  WALL_H,
} from "./constants";
import type { Avatar, Mover } from "./types";

/** Delays (steps) before a hop that the plan tries, and how long a hop is followed. */
export const MAX_DELAY = 24;
export const HOP_LOOK = 34;

export interface Outcome {
  /** "fwd" crosses the rival's end line high enough, "back" the bot's own, "none" neither. */
  readonly kind: "fwd" | "back" | "none";
  /** Height at the line, for a goal. */
  readonly height: number;
}

const DT = 1 / 60;

/**
 * A cheap, light flight of a ball (plain arithmetic, no kit world) that says where it ends up: a
 * goal at either end, or nothing within 2.5 s. It follows the same rules as the core's ball, to
 * within a unit or two, and is what the bot uses to compare many hits.
 */
export const outcomeOf = (ball: Mover): Outcome => {
  let { x, y, vx, vy } = ball;
  for (let i = 0; i < 150; i += 1) {
    vy -= BALL_GRAVITY * DT;
    x += vx * DT;
    y += vy * DT;
    if (y < BALL_R) {
      y = BALL_R;
      vy = -vy < 8 ? 0 : -vy * BALL_BOUNCE;
      if (vy === 0) vx = Math.sign(vx) * Math.max(0, Math.abs(vx) - ROLL_DECEL * DT);
    }
    if (y > FIELD_H - BALL_R) {
      y = FIELD_H - BALL_R;
      vy = -Math.abs(vy) * BALL_BOUNCE;
    }
    if (y < WALL_H && (x < BALL_R || x > FIELD_W - BALL_R)) {
      x = x < BALL_R ? BALL_R : FIELD_W - BALL_R;
      vx = -vx * BALL_BOUNCE;
    }
    if (y >= WALL_H && x > FIELD_W) return { kind: "fwd", height: y };
    if (y >= WALL_H && x < 0) return { kind: "back", height: y };
  }
  return { kind: "none", height: 0 };
};

/** How good an outcome is for the bot; a goal beats any push, an own goal is the worst thing. */
export const valueOfOutcome = (out: Outcome, after: Mover, readsGoals: boolean): number => {
  const push = 0.02 * Math.max(-4, Math.min(4, after.vx / 10));
  if (!readsGoals) return 5 * push;
  if (out.kind === "fwd") return 10 + Math.min(4, Math.max(0, out.height - WALL_H)) * 0.05 + push;
  if (out.kind === "back") return -10 + push;
  return push;
};

export interface HopPlan {
  /** The tick the plan was made at; `table[dir][j]` is hopping `j` steps after it. */
  readonly t0: number;
  readonly table: Readonly<Record<"1" | "-1", readonly number[]>>;
}

/**
 * The value of hopping toward `dir` after `delay` idle steps, for an avatar facing +x: step the
 * avatar through the hop against the ball's path, find the first part that meets the ball, and
 * score where that hit sends it against where it was going.
 */
const hopValue = (
  me: Avatar,
  dir: 1 | -1,
  delay: number,
  path: readonly Mover[],
  from: number,
  baseline: number,
  readsGoals: boolean,
): number => {
  let idle = me;
  for (let i = 0; i < delay; i += 1) idle = stepAvatar(idle);
  let a = startHop(idle, dir, 1);
  for (let k = 1; k <= HOP_LOOK; k += 1) {
    a = stepAvatar(a);
    const ball = path[from + delay + k];
    if (ball === undefined) return 0;
    const hit = contactOf(a, 1, ball);
    if (hit === null) continue;
    const after = hitBall(a, 1, hit);
    return valueOfOutcome(outcomeOf(after), after, readsGoals) - baseline;
  }
  return 0;
};

/** The whole table of hop values for both directions and delays 0 to `MAX_DELAY`. */
export const makePlan = (
  t0: number,
  me: Avatar,
  path: readonly Mover[],
  from: number,
  readsGoals: boolean,
): HopPlan => {
  const now = path[from] as Mover;
  const baseline = valueOfOutcome(outcomeOf(now), now, readsGoals);
  const row = (dir: 1 | -1): number[] =>
    Array.from({ length: MAX_DELAY + 1 }, (_, j) =>
      canHop(me) ? hopValue(me, dir, j, path, from, baseline, readsGoals) : 0,
    );
  return { t0, table: { "1": row(1), "-1": row(-1) } };
};

/** The ball's flight from an observation `lag` steps old, as far ahead as a plan may look. */
export const planPath = (seen: Mover, lag: number, rng: Rng): Mover[] =>
  flightPath(seen, lag + MAX_DELAY + HOP_LOOK + 2, rng);

import type { BotLevel, LevelTable } from "../../bot/types";
import {
  BALL_DRAG,
  BALL_R,
  HALF,
  MIDLINE_GAP,
  POOL_H,
  POOL_W,
  SWIMMER_R,
  SWIMMER_SPEED,
  WALL_RESTITUTION,
} from "./constants";
import type { BallView, Mover, Vec } from "./types";

/** What each level knows and does. Everything is read from the seat's own view (all of it is public). */
export interface Tactics {
  /** Steps of ball flight it looks ahead (0 = the ball where it is now). */
  readonly predict: number;
  /** Does the look-ahead bounce off the side walls? */
  readonly bounce: boolean;
  /** Gets behind the ball on the line from the rival's end line, instead of swimming straight at it. */
  readonly behind: boolean;
  /** Falls back to its end when the ball is in the rival's half. */
  readonly fallback: boolean;
  /** Banks the ball off a side wall past the rival swimmer. */
  readonly bank: boolean;
  /** Stands on the line between the ball and its end when defending. */
  readonly defend: boolean;
  /** Dashes to clear a ball that is heading at its end. */
  readonly clear: boolean;
  /** Dashes when the rival has just dashed and cannot answer. */
  readonly punish: boolean;
  /** Dashes at a ball this close (surface to surface). */
  readonly reach: number;
}

export const TACTICS: LevelTable<Tactics> = {
  1: {
    predict: 0,
    bounce: false,
    behind: false,
    fallback: false,
    bank: false,
    defend: false,
    clear: false,
    punish: false,
    reach: 8,
  },
  2: {
    predict: 18,
    bounce: false,
    behind: true,
    fallback: true,
    bank: false,
    defend: false,
    clear: true,
    punish: false,
    reach: 10,
  },
  3: {
    predict: 30,
    bounce: true,
    behind: true,
    fallback: true,
    bank: true,
    defend: true,
    clear: true,
    punish: true,
    reach: 12,
  },
};

/** The rival's end line, as a point in the seat's frame. */
const RIVAL_END: Vec = { x: POOL_W / 2, y: 0 };
/** Where the swimmer waits to guard its own end. */
const HOME: Vec = { x: POOL_W / 2, y: 138 };
const BEHIND = BALL_R + SWIMMER_R + 2;
const OWN_ZONE = { yMin: HALF + MIDLINE_GAP, yMax: POOL_H - SWIMMER_R } as const;

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

export const unit = (from: Vec, to: Vec): Vec => {
  const d = distance(from, to);
  return d < 1e-9 ? { x: 0, y: 0 } : { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
};

/** The ball `ticks` steps from now: drag, and (when asked) bounces off the side walls. */
export const predictBall = (ball: Mover, ticks: number, bounce: boolean): Mover => {
  let { x, y, vx, vy } = ball;
  const keep = 1 - BALL_DRAG / 60;
  for (let i = 0; i < ticks; i += 1) {
    vx *= keep;
    vy *= keep;
    x += vx / 60;
    y += vy / 60;
    if (!bounce) continue;
    if (x < BALL_R) [x, vx] = [BALL_R + (BALL_R - x), Math.abs(vx) * WALL_RESTITUTION];
    if (x > POOL_W - BALL_R) {
      [x, vx] = [POOL_W - BALL_R - (x - (POOL_W - BALL_R)), -Math.abs(vx) * WALL_RESTITUTION];
    }
  }
  return { x, y, vx, vy };
};

/** Folds an x that left the pool back in, as a bounced path would. */
const fold = (x: number): number => {
  const span = 2 * POOL_W;
  const m = ((x % span) + span) % span;
  return m > POOL_W ? span - m : m;
};

/** Where the path from the ball to `aim` crosses a row, with wall bounces folded in. */
const pathAt = (ball: Vec, aim: Vec, row: number): number =>
  fold(ball.x + (aim.x - ball.x) * ((row - ball.y) / (aim.y - ball.y)));

/** A rival swimmer this close (units) to the straight path blocks it: time to bank the ball off a wall. */
const BLOCKED = 16;
/** A bank is only tried from the side of the pool, where the wall is a short way off. */
const BANK_FROM = 25;

/** Where to aim the ball: straight at the rival's end, or off a side wall when the rival blocks the way. */
const aimPoint = (view: BallView, ball: Vec, bank: boolean): Vec => {
  if (!bank) return RIVAL_END;
  const straight = Math.abs(pathAt(ball, RIVAL_END, view.rival.y) - view.rival.x);
  if (straight >= BLOCKED || Math.abs(ball.x - POOL_W / 2) < BANK_FROM) return RIVAL_END;
  const left: Vec = { x: -POOL_W / 2, y: 0 };
  const right: Vec = { x: 1.5 * POOL_W, y: 0 };
  const gap = (aim: Vec): number => Math.abs(pathAt(ball, aim, view.rival.y) - view.rival.x);
  return gap(left) >= gap(right) ? left : right;
};

/** The ball as this level sees it. */
export const seenBall = (view: BallView, tactics: Tactics): Mover =>
  tactics.predict === 0 ? view.ball : predictBall(view.ball, tactics.predict, tactics.bounce);

/** True when the swimmer is already on the far side of the ball from where it wants the ball to go. */
const isBehind = (me: Vec, ball: Vec, aim: Vec): boolean => {
  const toBall = unit(me, ball);
  const toAim = unit(ball, aim);
  return distance(me, ball) < 48 && toBall.x * toAim.x + toBall.y * toAim.y > 0.75;
};

/** Where the swimmer wants to be, in the seat's frame. */
export const targetFor = (view: BallView, level: BotLevel): Vec => {
  const tactics = TACTICS[level];
  const ball = seenBall(view, tactics);
  if (!tactics.behind) return ball;
  const inRivalHalf = ball.y < HALF - BALL_R;
  if (tactics.fallback && inRivalHalf && ball.vy < 8) {
    return tactics.defend ? { x: POOL_W / 2 + (ball.x - POOL_W / 2) * 0.5, y: 130 } : HOME;
  }
  const aim = aimPoint(view, ball, tactics.bank);
  if (isBehind(view.me, ball, aim)) return ball;
  const back = unit(aim, ball);
  return { x: ball.x + back.x * BEHIND, y: ball.y + back.y * BEHIND };
};

/** Where a swimmer ends up `ticks` steps after heading along `dir`, kept in its own half. */
export const reach = (me: Vec, dir: Vec, ticks: number): Vec => ({
  x: Math.min(POOL_W - SWIMMER_R, Math.max(SWIMMER_R, me.x + (dir.x * SWIMMER_SPEED * ticks) / 60)),
  y: Math.min(OWN_ZONE.yMax, Math.max(OWN_ZONE.yMin, me.y + (dir.y * SWIMMER_SPEED * ticks) / 60)),
});

/** Does the swimmer move fast enough, toward the ball, for a dash to carry it into the ball? */
const lined = (view: BallView): boolean => {
  const speed = Math.hypot(view.me.vx, view.me.vy);
  if (speed < 10) return false;
  const toBall = unit(view.me, view.ball);
  return (view.me.vx * toBall.x + view.me.vy * toBall.y) / speed > 0.8;
};

/** Whether to tap the dash now, from what the view shows. */
export const shouldDash = (view: BallView, level: BotLevel): boolean => {
  if (view.me.cooldown > 0 || !lined(view)) return false;
  const tactics = TACTICS[level];
  const gap = distance(view.me, view.ball) - BALL_R - SWIMMER_R;
  if (gap < tactics.reach) return true;
  if (tactics.clear && view.ball.vy > 15 && view.ball.y > 100 && gap < 30) return true;
  return tactics.punish && view.rival.cooldown > 40 && gap < 26;
};

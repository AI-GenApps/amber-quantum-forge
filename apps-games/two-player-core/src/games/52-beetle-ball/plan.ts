import type { LevelTable } from "../../bot/types";
import {
  ARENA_H,
  ARENA_W,
  BALL_DAMPING,
  BALL_R,
  BASE_LINE,
  BEETLE_R,
  BEETLE_SPEED,
  MITES,
  WARN_R,
} from "./constants";
import type { BeetleView, Vec } from "./types";

export interface Tuning {
  /** Steps between two decisions: the bot's reaction time (never under the 8-step floor). */
  readonly interval: number;
  /** Steps of straight travel each heading is judged over. */
  readonly look: number;
  /** Steps ahead the ball's drift is predicted (0: it is judged where it is now). */
  readonly predict: number;
  /** Goes straight at the ball instead of getting behind it first. */
  readonly direct: boolean;
  /**
   * How the bot treats mites. 0: only turns away once it is within 6 units of a warning radius.
   * Above 0: keeps that many units clear of the radius all along its path.
   */
  readonly clear: number;
  readonly shoulder: boolean;
  readonly defend: boolean;
  readonly bank: boolean;
  readonly bait: boolean;
}

/** Easy reacts 0.4 s late, medium 0.2 s, hard 0.13 s (the adapters' 8-step floor). */
export const TUNING: LevelTable<Tuning> = {
  1: {
    interval: 24,
    look: 12,
    predict: 0,
    direct: true,
    clear: 0,
    shoulder: false,
    defend: false,
    bank: false,
    bait: false,
  },
  2: {
    interval: 12,
    look: 24,
    predict: 0,
    direct: false,
    clear: 6,
    shoulder: true,
    defend: false,
    bank: false,
    bait: false,
  },
  3: {
    interval: 8,
    look: 24,
    predict: 30,
    direct: false,
    clear: 6,
    shoulder: true,
    defend: true,
    bank: true,
    bait: true,
  },
};

/** Easy only turns away from a mite when it is already this close to a warning radius. */
export const EASY_MITE_RANGE = 6;
/** The heading penalties: entering a mite's margin, and cutting through the ball. */
export const MITE_PENALTY = 300;
export const BALL_CUT_PENALTY = 40;
/** A ball slower than this is drifting and its path is worth predicting; a faster one is being pushed. */
export const DRIFT_SPEED = 14;

const SPAN = BALL_R + BEETLE_R;
/** Where the bot's own goal is: the middle of its base line, in its own frame. */
export const GOAL: Vec = { x: ARENA_W / 2, y: BASE_LINE.p1 };
export const RIVAL_GOAL: Vec = { x: ARENA_W / 2, y: BASE_LINE.p2 };

export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

const unit = (from: Vec, to: Vec): Vec => {
  const gap = dist(from, to);
  return gap === 0 ? { x: 0, y: 1 } : { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap };
};

const fold = (value: number, radius: number, size: number): number => {
  const span = size - 2 * radius;
  const wrapped = (((value - radius) % (2 * span)) + 2 * span) % (2 * span);
  return radius + (wrapped > span ? 2 * span - wrapped : wrapped);
};

/** Where the ball will be in `ticks` steps if nothing touches it: damped drift, folded at the walls. */
export const predictBall = (ball: BeetleView["ball"], ticks: number): Vec => {
  if (ticks <= 0) return { x: ball.x, y: ball.y };
  const t = ticks / 60;
  const reach = (1 - Math.exp(-BALL_DAMPING * t)) / BALL_DAMPING;
  return {
    x: fold(ball.x + ball.vx * reach, BALL_R, ARENA_W),
    y: fold(ball.y + ball.vy * reach, BALL_R, ARENA_H),
  };
};

/** Whether the straight way from `from` to `to` passes within `radius` of `block`. */
export const blocks = (from: Vec, to: Vec, block: Vec, radius: number): boolean => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  const s =
    len2 === 0
      ? 0
      : Math.min(1, Math.max(0, ((block.x - from.x) * dx + (block.y - from.y) * dy) / len2));
  return dist(block, { x: from.x + dx * s, y: from.y + dy * s }) < radius;
};

/** Where to push the ball: the goal, or its mirror image off a side wall when the rival stands in the way. */
export const aimPoint = (ball: Vec, rival: Vec, bank: boolean): Vec => {
  if (!bank || !blocks(ball, GOAL, rival, SPAN + 2)) return GOAL;
  const left = { x: 0 - GOAL.x, y: GOAL.y };
  const right = { x: 2 * ARENA_W - GOAL.x, y: GOAL.y };
  const options = [left, right].filter((p) => !blocks(ball, p, rival, SPAN + 2));
  const best = options.sort((a, b) => dist(ball, a) - dist(ball, b))[0];
  return best ?? GOAL;
};

/** Which mites are near enough to matter, as distances beyond their warning radius. */
const miteGap = (p: Vec): number => Math.min(...MITES.map((m) => dist(p, m) - WARN_R));

/** Whether the ball sits close enough to a mite that a chasing beetle risks a scare. */
export const nearMite = (p: Vec, within: number): boolean => miteGap(p) < within;

/**
 * The point the bot is heading for: the ball when it can just push, else the spot behind the ball
 * on the far side from its goal. Medium shoulders a rival that is nearer the ball, hard also
 * defends its rival's end and leaves a ball that sits by a mite to the rival.
 */
export const targetFor = (view: BeetleView, tuning: Tuning): Vec => {
  const { me, rival } = view;
  const drifting = Math.hypot(view.ball.vx, view.ball.vy) < DRIFT_SPEED;
  const ball = predictBall(view.ball, drifting ? tuning.predict : 0);
  if (tuning.direct) return ball;
  const rivalCloser = dist(rival, ball) < dist(me, ball);
  if (tuning.bait && rivalCloser && nearMite(ball, 10)) return { x: me.x, y: me.y };
  if (tuning.defend && rivalCloser && ball.y < ARENA_H * 0.44) {
    const to = unit(ball, RIVAL_GOAL);
    return { x: ball.x + to.x * (SPAN + 3), y: ball.y + to.y * (SPAN + 3) };
  }
  if (tuning.shoulder && rivalCloser) return { x: rival.x, y: rival.y };
  const aim = aimPoint(ball, rival, tuning.bank);
  const push = unit(ball, aim);
  const along = (me.x - ball.x) * push.x + (me.y - ball.y) * push.y;
  const across = (me.x - ball.x) * push.y - (me.y - ball.y) * push.x;
  if (along < -SPAN && Math.abs(across) < SPAN) return ball;
  return { x: ball.x - push.x * (SPAN + 2), y: ball.y - push.y * (SPAN + 2) };
};

const clampTo = (p: Vec): Vec => ({
  x: Math.min(ARENA_W - BEETLE_R, Math.max(BEETLE_R, p.x)),
  y: Math.min(ARENA_H - BEETLE_R, Math.max(BEETLE_R, p.y)),
});

/** How good a heading looks: closer to the target after `look` steps, clear of mites, not cutting through the ball. */
export const valueOfHeading = (
  view: BeetleView,
  heading: Vec,
  target: Vec,
  tuning: Tuning,
): number => {
  const { me } = view;
  const step = (BEETLE_SPEED / 60) * tuning.look;
  const samples = [1 / 3, 2 / 3, 1].map((f) =>
    clampTo({ x: me.x + heading.x * step * f, y: me.y + heading.y * step * f }),
  );
  const end = samples[2] as Vec;
  let value = 0 - dist(end, target);
  if (tuning.clear > 0) {
    if (samples.some((p) => miteGap(p) < tuning.clear)) value -= MITE_PENALTY;
  } else if (miteGap(me) < EASY_MITE_RANGE && miteGap(end) < miteGap(me)) {
    value -= MITE_PENALTY;
  }
  const pushing = dist(target, view.ball) < 1;
  if (!pushing && !tuning.direct && samples.some((p) => dist(p, view.ball) < SPAN + 1)) {
    value -= BALL_CUT_PENALTY;
  }
  return value;
};

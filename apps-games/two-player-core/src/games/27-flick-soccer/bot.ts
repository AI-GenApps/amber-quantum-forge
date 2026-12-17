import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { clamp, degToRad } from "../../kits/aim";
import { BALL_R, DISC_R, FLICK_SPEED, MAX_PULL, MIN_PULL, PITCH_H, PITCH_W } from "./constants";
import { type GoalSide, simulate, withLaunch } from "./pitch";
import type { FlickAction, FlickView, Layout, PieceView } from "./types";

export type FlickBotLevel = BotLevel;

export interface FlickBotSettings {
  /** Candidate flicks tried (each is played out on a copy of the pitch). */
  readonly candidates: number;
  /** Direction and power error when the flick is finally thrown. */
  readonly angleDeg: number;
  readonly powerError: number;
  /** Chance of throwing a random one of the 10 best candidates instead of the best. */
  readonly loose: number;
  /** Steps the bot waits after its aim phase starts. */
  readonly think: number;
  /** Whether bank shots off the side walls are tried. */
  readonly banks: boolean;
  /** Weight of leaving a rival disc close to the ball. */
  readonly exposure: number;
}

/** Easy: 12 candidates, 8 degrees and 15% off, 25% loose, 1.2 s. Hard: 80, 1.5 degrees, 3%, 0.5 s. */
export const FLICK_BOT_LEVELS: LevelTable<FlickBotSettings> = {
  1: {
    candidates: 12,
    angleDeg: 8,
    powerError: 0.15,
    loose: 0.25,
    think: 72,
    banks: false,
    exposure: 0,
  },
  2: {
    candidates: 40,
    angleDeg: 4,
    powerError: 0.07,
    loose: 0,
    think: 48,
    banks: true,
    exposure: 0,
  },
  3: {
    candidates: 80,
    angleDeg: 1.5,
    powerError: 0.03,
    loose: 0,
    think: 30,
    banks: true,
    exposure: 12,
  },
};

export const POWERS = [0.4, 0.65, 0.9, 1] as const;
/** Steps of a planned flick played out (4 s is enough for the ball to come to rest or leave). */
const PLAN_TICKS = 240;
/** A played-out flick is judged once every piece is slower than this: what is left is a short slide. */
const COAST_SPEED = 25;
const MIN_POWER = 0.2;

/** One flick in the viewer's frame: a disc, the direction it flies (radians) and the power (0 to 1). */
export interface Candidate {
  readonly disc: number;
  readonly angle: number;
  readonly power: number;
}

const GOAL_CENTRE = { x: PITCH_W / 2, y: 0 } as const;

const angleTo = (from: PieceView, x: number, y: number): number =>
  Math.atan2(y - from.y, x - from.x);

/** The point just behind the ball, seen from `goal`, where a disc must strike to send it that way. */
const strikePoint = (ball: PieceView, goal: { x: number; y: number }): { x: number; y: number } => {
  const dx = ball.x - goal.x;
  const dy = ball.y - goal.y;
  const length = Math.hypot(dx, dy) || 1;
  const gap = DISC_R + BALL_R;
  return { x: ball.x + (dx / length) * gap, y: ball.y + (dy / length) * gap };
};

/** Targets for a disc: the ball itself, the strike point toward goal and toward the two bank images. */
export const aimPoints = (ball: PieceView, banks: boolean): { x: number; y: number }[] => {
  const goals = banks
    ? [GOAL_CENTRE, { x: -GOAL_CENTRE.x, y: 0 }, { x: 2 * PITCH_W - GOAL_CENTRE.x, y: 0 }]
    : [GOAL_CENTRE];
  return [{ x: ball.x, y: ball.y }, ...goals.map((goal) => strikePoint(ball, goal))];
};

const systematic = (view: FlickView, settings: FlickBotSettings): Candidate[] => {
  const targets = aimPoints(view.ball, settings.banks);
  const list: Candidate[] = [];
  view.me.forEach((disc, index) => {
    for (const target of targets) {
      for (const power of POWERS) {
        list.push({ disc: index, angle: angleTo(disc, target.x, target.y), power });
      }
    }
  });
  return list;
};

/** The planned flicks: the systematic ones in random order, topped up with random flicks. */
export const candidatesFor = (
  view: FlickView,
  settings: FlickBotSettings,
  rng: Rng,
): Candidate[] => {
  const list = rng.shuffle(systematic(view, settings)).slice(0, settings.candidates);
  while (list.length < settings.candidates) {
    list.push({
      disc: rng.int(view.me.length),
      angle: rng.float(0, 2 * Math.PI),
      power: rng.float(0.3, 1),
    });
  }
  return list;
};

const toLayout = (view: FlickView): Layout => ({ low: view.me, high: view.rival, ball: view.ball });

/** The disc's launch velocity (viewer frame) for a candidate. */
export const velocityOf = (candidate: Candidate): { vx: number; vy: number } => ({
  vx: Math.cos(candidate.angle) * FLICK_SPEED * candidate.power,
  vy: Math.sin(candidate.angle) * FLICK_SPEED * candidate.power,
});

/** How good the settled pitch is for the bot's seat (low): goals, then how far up the ball is. */
export const worthOf = (
  goal: GoalSide | null,
  layout: Layout,
  settings: FlickBotSettings,
): number => {
  if (goal === "high") return 1000;
  if (goal === "low") return -1000;
  const { ball } = layout;
  let score = (PITCH_H - ball.y) * 0.6 - Math.abs(ball.x - PITCH_W / 2) * 0.15;
  score -= Math.max(0, ball.y - 110) * 0.5;
  if (settings.exposure > 0) {
    for (const disc of layout.high) {
      const gap = Math.hypot(disc.x - ball.x, disc.y - ball.y);
      if (gap < 50) score -= ((50 - gap) / 50) * settings.exposure;
    }
  }
  return score;
};

const evaluate = (
  view: FlickView,
  candidate: Candidate,
  settings: FlickBotSettings,
  rng: Rng,
): number => {
  const { vx, vy } = velocityOf(candidate);
  const start = withLaunch(toLayout(view), "low", candidate.disc, vx, vy);
  const result = simulate(start, PLAN_TICKS, rng, COAST_SPEED);
  return worthOf(result.goal, result.layout, settings);
};

/** Best candidate (or one of the 10 best, when the level is loose). */
export const choose = (view: FlickView, settings: FlickBotSettings, rng: Rng): Candidate => {
  const ranked = candidatesFor(view, settings, rng)
    .map((candidate) => ({ candidate, value: evaluate(view, candidate, settings, rng) }))
    .sort((a, b) => b.value - a.value);
  const pool = rng.chance(settings.loose) ? ranked.slice(0, 10) : ranked.slice(0, 1);
  return rng.pick(pool).candidate;
};

const bell = (rng: Rng): number => (rng.next() + rng.next() + rng.next()) / 1.5 - 1;

/** The pull action for a candidate, thrown with the level's direction and power error. */
export const throwOf = (
  candidate: Candidate,
  settings: FlickBotSettings,
  rng: Rng,
): Extract<FlickAction, { type: "aim" }> => {
  const angle = candidate.angle + bell(rng) * degToRad(settings.angleDeg);
  const power = clamp(candidate.power + bell(rng) * settings.powerError, MIN_POWER, 1);
  const length = Math.max(MIN_PULL + 1, power * MAX_PULL);
  return {
    type: "aim",
    disc: candidate.disc,
    dx: 0 - Math.cos(angle) * length,
    dy: 0 - Math.sin(angle) * length,
  };
};

/**
 * Bot class M: a heuristic scorer. When its aim phase has run for its thinking time it plays out a
 * set of candidate flicks on copies of the pitch, throws the best with the level's error, and acts
 * through the same `aim` then `release` a finger would send.
 */
export const createFlickBot = (): Bot<FlickView, FlickAction | null> => {
  let plan: Extract<FlickAction, { type: "aim" }> | null = null;
  let sent = false;
  /** Flicks the seat had thrown when the plan was made: a new count means a new turn. */
  let planFor = -1;
  let lastTick = 0;
  const reset = (): void => {
    plan = null;
    sent = false;
    planFor = -1;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng, level) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      if (!view.myTurn || view.over) return null;
      if (planFor !== view.flicks[view.you]) {
        plan = null;
        sent = false;
        planFor = view.flicks[view.you];
      }
      const settings = FLICK_BOT_LEVELS[level];
      if (view.phaseTicks < settings.think) return null;
      if (plan === null) plan = throwOf(choose(view, settings, rng), settings, rng);
      if (!sent) {
        sent = true;
        return plan;
      }
      return { type: "release" };
    },
  };
};

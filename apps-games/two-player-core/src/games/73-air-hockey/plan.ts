import { HALF, MOUTH_LEFT, MOUTH_RIGHT, PADDLE_RADIUS, PUCK_RADIUS, WIDTH } from "./constants";
import type { Mover, Point } from "./types";

/** What the bot may do at each level, per the plan: how late, how loose, how fast, how clever. */
export interface HockeyLevel {
  /** Steps old the puck reading is (reaction time). */
  readonly delay: number;
  /** Tracking noise: the aim point wanders by up to this many units. */
  readonly noise: number;
  /** Share of the paddle speed cap the bot uses. */
  readonly speed: number;
  /** Wall bounces the bot can foresee when it predicts where the puck will arrive. */
  readonly bounces: number;
  /** Where on its own side it blocks. */
  readonly defendY: number;
  /** Attacks a slow puck anywhere in its half; otherwise only when the puck is close. */
  readonly attackSlow: boolean;
  /** Chance, each time a shot comes at the bot, that it misjudges where the puck will arrive. */
  readonly lapse: number;
  /** Aims at the rival goal's corners or banks off a wall instead of a straight shot. */
  readonly clever: boolean;
}

export const HOCKEY_LEVELS: Readonly<Record<1 | 2 | 3, HockeyLevel>> = {
  1: {
    delay: 15,
    noise: 8,
    speed: 0.55,
    bounces: 0,
    defendY: 168,
    attackSlow: false,
    lapse: 0.35,
    clever: false,
  },
  2: {
    delay: 7,
    noise: 4,
    speed: 0.8,
    bounces: 1,
    defendY: 160,
    attackSlow: true,
    lapse: 0.15,
    clever: false,
  },
  3: {
    delay: 3,
    noise: 1.5,
    speed: 1,
    bounces: 2,
    defendY: 152,
    attackSlow: true,
    lapse: 0.07,
    clever: true,
  },
};

export const CONTACT = PUCK_RADIUS + PADDLE_RADIUS;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Folds an x position back into the rink as if the puck bounced off the side walls, up to `limit` times. */
export const foldX = (x: number, limit: number): number => {
  const low = PUCK_RADIUS;
  const width = WIDTH - 2 * PUCK_RADIUS;
  const shifted = x - low;
  const bounces = Math.floor(Math.abs(shifted) / width) + (shifted < 0 ? 1 : 0);
  if (bounces > limit) return clamp(x, low, WIDTH - PUCK_RADIUS);
  const phase = ((shifted % (2 * width)) + 2 * width) % (2 * width);
  return low + (phase <= width ? phase : 2 * width - phase);
};

/** Where the puck crosses the line y = `line`, or null when it is not heading there. */
export const arrivalX = (puck: Mover, line: number, bounces: number): number | null => {
  if (puck.vy <= 1e-6) return null;
  const time = (line - puck.y) / puck.vy;
  if (time < 0) return null;
  return foldX(puck.x + puck.vx * time, bounces);
};

/** Distance from `point` to the segment a-b. */
export const distanceToSegment = (point: Point, a: Point, b: Point): number => {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const len2 = ex * ex + ey * ey;
  const t = len2 === 0 ? 0 : clamp(((point.x - a.x) * ex + (point.y - a.y) * ey) / len2, 0, 1);
  return Math.hypot(point.x - (a.x + ex * t), point.y - (a.y + ey * t));
};

export interface Shot {
  /** The point the puck is sent towards (a mirrored goal point for a bank shot). */
  readonly aim: Point;
  readonly clearance: number;
}

/** Straight shot to a goal point, scored by how far the rival paddle is from the path. */
const direct = (from: Point, goal: Point, rival: Point): Shot => ({
  aim: goal,
  clearance: distanceToSegment(rival, from, goal),
});

/** Bank shot off the left or right wall, aimed at the mirror image of the goal point. */
const bank = (from: Point, goal: Point, rival: Point, wallX: number): Shot => {
  const image = { x: 2 * wallX - goal.x, y: goal.y };
  const t = (from.x - wallX) / (from.x - image.x);
  const bounce = { x: wallX, y: from.y + (image.y - from.y) * t };
  return {
    aim: image,
    clearance: Math.min(
      distanceToSegment(rival, from, bounce),
      distanceToSegment(rival, bounce, goal),
    ),
  };
};

/**
 * Where to send the puck. Easy bots just clear it upfield; medium aim at the goal's middle; hard
 * pick the corner or the bank that keeps furthest from the rival paddle.
 */
export const chooseShot = (
  level: HockeyLevel,
  from: Point,
  rival: Point,
  jitter: number,
): Point => {
  if (!level.clever) {
    const x = level.attackSlow ? WIDTH / 2 : clamp(from.x + jitter, MOUTH_LEFT, MOUTH_RIGHT);
    return { x, y: 0 };
  }
  const inset = 5;
  const goals: Point[] = [
    { x: MOUTH_LEFT + inset, y: 0 },
    { x: MOUTH_RIGHT - inset, y: 0 },
  ];
  const shots: Shot[] = goals.map((goal) => direct(from, goal, rival));
  const banks = [PUCK_RADIUS, WIDTH - PUCK_RADIUS];
  for (const wallX of banks) {
    // A bank only works when the puck is not tight against that wall.
    if (Math.abs(from.x - wallX) > 14) shots.push(bank(from, { x: WIDTH / 2, y: 0 }, rival, wallX));
  }
  return shots.reduce((best, shot) => (shot.clearance > best.clearance + 2 ? shot : best)).aim;
};

/** Which half the point lies in. */
export const inOwnHalf = (puck: Point): boolean => puck.y >= HALF;

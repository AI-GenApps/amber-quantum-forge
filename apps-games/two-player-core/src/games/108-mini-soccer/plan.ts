import type { HeuristicLevel } from "../../bot/heuristic";
import type { BotLevel, LevelTable } from "../../bot/types";
import {
  BALL_RADIUS,
  CENTER_X,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  PLAYER_RADIUS,
  PLAYER_SPEED,
} from "./constants";
import type { SoccerView } from "./types";

export interface SoccerLevel {
  /** Steps between two decisions. */
  readonly period: number;
  /** Steps the bot sees the ball and the rival late (never below the 8-step floor for medium and hard). */
  readonly lag: number;
  /** Random push added to the stick, as a share of full deflection. */
  readonly noise: number;
  /** Goes back to defend when the rival is on the ball in the bot's half. */
  readonly defends: boolean;
  /** Aims at the corner away from the rival keeper and marks the rival's line to goal. */
  readonly aims: boolean;
}

export const SOCCER_LEVELS: LevelTable<SoccerLevel> = {
  1: { period: 21, lag: 12, noise: 0.15, defends: false, aims: false },
  2: { period: 12, lag: 8, noise: 0.07, defends: true, aims: false },
  3: { period: 6, lag: 8, noise: 0.02, defends: true, aims: true },
};

/** How much the scorer blurs the choice of direction. */
export const SOCCER_SCORING: LevelTable<HeuristicLevel> = {
  1: { noise: 0.2, random: 0.05 },
  2: { noise: 0.08, random: 0.01 },
  3: { noise: 0.02, random: 0 },
};

export interface Dir {
  readonly x: number;
  readonly y: number;
}

/** Sixteen stick directions plus "let go" (in the view's frame, y down). */
export const DIRECTIONS: readonly Dir[] = [
  { x: 0, y: 0 },
  ...Array.from({ length: 16 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 8),
    y: Math.sin((i * Math.PI) / 8),
  })),
];

const HORIZON = 0.3;
/** In a stand-off the bot switches between pushing at the ball and backing off every this many steps. */
export const STUCK_SWITCH = 30;
/** Own goal centre and the rival's, in the view's frame. */
export const OWN_GOAL: Dir = { x: CENTER_X, y: PITCH_HEIGHT };
export const RIVAL_GOAL: Dir = { x: CENTER_X, y: 0 };

const dist = (a: Dir, b: Dir): number => Math.hypot(a.x - b.x, a.y - b.y);

const unit = (x: number, y: number): Dir => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

/** The point the shot is aimed at: the goal centre, or the corner away from the rival keeper. */
export const aimPoint = (view: SoccerView, level: SoccerLevel): Dir => {
  if (!level.aims) return RIVAL_GOAL;
  const side = view.rival.keeper.x <= CENTER_X ? 1 : -1;
  return { x: CENTER_X + side * 11, y: 0 };
};

/** A point pulled back onto the pitch, where a player can actually stand. */
const inside = (point: Dir): Dir => ({
  x: Math.min(PITCH_WIDTH - PLAYER_RADIUS, Math.max(PLAYER_RADIUS, point.x)),
  y: Math.min(PITCH_HEIGHT - PLAYER_RADIUS, Math.max(PLAYER_RADIUS, point.y)),
});

/** Where the bot wants to stand: behind the ball to strike it, or between the ball and its goal to defend. */
export const goalPoint = (
  view: SoccerView,
  level: SoccerLevel,
  stuck: number | null = null,
): Dir => {
  const { ball, own, rival } = view;
  const mine = own.field;
  if (stuck !== null) {
    // A stand-off: play the ball for half a second, then give it room, and so on.
    return Math.floor(stuck / STUCK_SWITCH) % 2 === 0 ? ball : { x: CENTER_X, y: PITCH_HEIGHT / 2 };
  }
  if (!level.defends && !level.aims && level.period > 12) return ball;
  const ownReach = dist(mine, ball);
  const rivalReach = dist(rival.field, ball);
  if (level.defends && ball.y > PITCH_HEIGHT / 2 && rivalReach + 2 < ownReach) {
    const toBall = unit(ball.x - OWN_GOAL.x, ball.y - OWN_GOAL.y);
    const stand = level.aims ? 22 : 34;
    return {
      x: OWN_GOAL.x + toBall.x * Math.min(stand, dist(ball, OWN_GOAL) - 12),
      y: OWN_GOAL.y + toBall.y * Math.min(stand, dist(ball, OWN_GOAL) - 12),
    };
  }
  const aim = aimPoint(view, level);
  const along = unit(aim.x - ball.x, aim.y - ball.y);
  const gap = PLAYER_RADIUS + BALL_RADIUS + 3;
  const behind = { x: ball.x - along.x * gap, y: ball.y - along.y * gap };
  const offX = mine.x - ball.x;
  const offY = mine.y - ball.y;
  const ahead = offX * along.x + offY * along.y;
  const across = offX * -along.y + offY * along.x;
  if (ahead < -3 && Math.abs(across) < 7) {
    return { x: ball.x + along.x * 10, y: ball.y + along.y * 10 };
  }
  if (ahead > -6) {
    const side = across >= 0 ? 1 : -1;
    return inside({ x: behind.x - along.y * side * 16, y: behind.y + along.x * side * 16 });
  }
  return inside(behind);
};

/** How good a stick direction looks: closing on the goal point, and keeping off the edges. */
export const scoreDirection = (
  view: SoccerView,
  dir: Dir,
  level: SoccerLevel,
  stuck: number | null = null,
): number => {
  const { own } = view;
  const reach = PLAYER_SPEED * HORIZON;
  const next = {
    x: own.field.x + own.field.vx * 0.1 + dir.x * reach,
    y: own.field.y + own.field.vy * 0.1 + dir.y * reach,
  };
  let score = -dist(next, goalPoint(view, level, stuck));
  const margin = PLAYER_RADIUS;
  score -= Math.max(0, margin - next.x) * 3 + Math.max(0, next.x - (PITCH_WIDTH - margin)) * 3;
  score -= Math.max(0, margin - next.y) * 3 + Math.max(0, next.y - (PITCH_HEIGHT - margin)) * 3;
  // Staying put is a choice, not a default: a small cost keeps the player moving toward the goal point.
  if (dir.x === 0 && dir.y === 0) score -= 1;
  return score;
};

export const levelOf = (level: BotLevel): SoccerLevel => SOCCER_LEVELS[level];

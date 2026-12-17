import type { HeuristicLevel } from "../../bot/heuristic";
import type { LevelTable } from "../../bot/types";
import { CART_RADIUS, CART_SPEED, CENTER_X, CENTER_Y } from "./constants";
import { edgeDistance, outward } from "./deck";
import type { BumperView } from "./types";

export interface BumperLevel {
  /** Steps the bot sees the arena late; never below the 8-step floor. */
  readonly delay: number;
  /** Steps between two decisions. */
  readonly period: number;
  /** Random push added to the stick, as a share of full deflection. */
  readonly noise: number;
  /** Distance from the edge the bot tries to keep (before the deck shrinks). */
  readonly margin: number;
}

/** 0.4 s, 0.2 s and 0.1 s late; the hard bot is held at the 8-step floor. */
export const BUMPER_LEVELS: LevelTable<BumperLevel> = {
  1: { delay: 24, period: 8, noise: 0.12, margin: 6 },
  2: { delay: 12, period: 5, noise: 0.05, margin: 12 },
  3: { delay: 8, period: 3, noise: 0.03, margin: 10 },
};

/** How much the heuristic scorer blurs the choice of direction. */
export const BUMPER_SCORING: LevelTable<HeuristicLevel> = {
  1: { noise: 0.25, random: 0.08 },
  2: { noise: 0.1, random: 0.02 },
  3: { noise: 0.02, random: 0 },
};

export interface Dir {
  readonly x: number;
  readonly y: number;
}

/** Sixteen stick directions plus "let go". */
export const DIRECTIONS: readonly Dir[] = [
  { x: 0, y: 0 },
  ...Array.from({ length: 16 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 8),
    y: Math.sin((i * Math.PI) / 8),
  })),
];

export interface Memory {
  /** Steps left of backing off after a hit (medium level). */
  backoff: number;
}

const HORIZON = 0.35;

const dist = (a: Dir, b: Dir): number => Math.hypot(a.x - b.x, a.y - b.y);

const unit = (x: number, y: number): Dir => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

const LINED = 0.8;

/**
 * The inside lane: a point just inside the rival, on the line from the rival to the deck centre's
 * side of the nearest edge. A bot on the edge's side of the rival swings round to it instead of
 * driving through the rival.
 */
const insideLane = (view: BumperView): { goal: Dir; lined: boolean } => {
  const { own, rival, deck } = view;
  const edge = outward(deck, rival.x, rival.y);
  const reach = CART_RADIUS * 2 - 1;
  const along = (own.x - rival.x) * edge.x + (own.y - rival.y) * edge.y;
  const across = (own.x - rival.x) * -edge.y + (own.y - rival.y) * edge.x;
  const side = across >= 0 ? 1 : -1;
  if (along > -4) {
    return {
      goal: {
        x: rival.x - edge.x * reach - edge.y * side * 14,
        y: rival.y - edge.y * reach + edge.x * side * 14,
      },
      lined: false,
    };
  }
  const toRival = unit(rival.x - own.x, rival.y - own.y);
  const lined = toRival.x * edge.x + toRival.y * edge.y > LINED && dist(own, rival) < 30;
  return { goal: { x: rival.x - edge.x * reach, y: rival.y - edge.y * reach }, lined };
};

/** Where the bot aims to be: depends on the level (see the rules file). */
export const goalPoint = (view: BumperView, level: 1 | 2 | 3, memory: Memory): Dir => {
  const { own, rival, deck } = view;
  if (level === 1) return rival;
  if (memory.backoff > 0) return { x: own.x + (own.x - rival.x), y: own.y + (own.y - rival.y) };
  const lane = insideLane(view);
  if (level === 2) return lane.lined ? rival : lane.goal;
  const ownSpeed = Math.hypot(own.vx, own.vy);
  const rivalSpeed = Math.hypot(rival.vx, rival.vy);
  if (edgeDistance(deck, rival.x, rival.y) < 14 && ownSpeed >= rivalSpeed) return rival;
  return lane.lined ? rival : lane.goal;
};

/** True when the rival is coming straight at the bot fast enough to step aside from. */
export const chargeFrom = (view: BumperView): Dir | null => {
  const { own, rival } = view;
  const speed = Math.hypot(rival.vx, rival.vy);
  if (speed < 25 || dist(own, rival) > 32) return null;
  const toOwn = unit(own.x - rival.x, own.y - rival.y);
  const heading = unit(rival.vx, rival.vy);
  if (toOwn.x * heading.x + toOwn.y * heading.y < 0.85) return null;
  return heading;
};

/** How good a stick direction looks: safe from the edge, and closing on the level's goal point. */
export const scoreDirection = (
  view: BumperView,
  dir: Dir,
  level: 1 | 2 | 3,
  setting: BumperLevel,
  memory: Memory,
): number => {
  const { own, deck } = view;
  const reach = CART_SPEED * HORIZON;
  const next = { x: own.x + own.vx * 0.2 + dir.x * reach, y: own.y + own.vy * 0.2 + dir.y * reach };
  const shrink = deck.hx / 35;
  const margin = setting.margin * (level === 1 ? 1 : shrink);
  const edge = edgeDistance(deck, next.x, next.y);
  let score = -Math.max(0, margin - edge) * 4;
  const goal = goalPoint(view, level, memory);
  score -= dist(next, goal) * 0.5;
  if (level === 3) {
    const charge = chargeFrom(view);
    if (charge) {
      const side = { x: -charge.y, y: charge.x };
      const towardCentre = side.x * (CENTER_X - own.x) + side.y * (CENTER_Y - own.y) >= 0 ? 1 : -1;
      score += (dir.x * side.x + dir.y * side.y) * towardCentre * 40;
      score += (dir.x * charge.x + dir.y * charge.y) * 20;
    }
  }
  return score;
};

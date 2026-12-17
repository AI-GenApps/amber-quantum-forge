import type { Rng } from "@web-games/kit";
import { clamp } from "../../kits/aim";
import {
  CUP_IN,
  CUP_RIM,
  DISTANCE_SPAN,
  DRIFT,
  FULL_SPEED,
  MIN_DISTANCE,
  MIN_SPEED,
  MIN_SWIPE,
  RIM_PUSH,
  TABLE_DEPTH,
  TABLE_HOP,
  TABLE_WIDTH,
  THROWER_Y,
} from "./constants";
import type { Cup, CupAction, TossKind } from "./types";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const swipeLength = (action: CupAction): number => Math.hypot(action.dx, action.dy);

/** A swipe counts when it is finite, goes up, and is long and fast enough. */
export const isSwipe = (action: unknown): action is CupAction => {
  if (action === null || typeof action !== "object") return false;
  const swipe = action as Partial<CupAction>;
  const { dx, dy, speed } = swipe;
  if (swipe.type !== "swipe") return false;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(speed)) return false;
  const length = Math.hypot(dx as number, dy as number);
  return (dy as number) < 0 && length >= MIN_SWIPE && (speed as number) >= MIN_SPEED;
};

/** Distance from the thrower in table units: a pure function of the swipe speed. */
export const throwDistance = (speed: number): number =>
  MIN_DISTANCE + DISTANCE_SPAN * clamp(speed / FULL_SPEED, 0, 1);

/** Where the ball first lands. A straight swipe goes straight; drift grows with the distance. */
export const landingPoint = (action: CupAction): Point => {
  const distance = throwDistance(action.speed);
  const ratio = action.dx / swipeLength(action);
  return { x: TABLE_WIDTH / 2 + ratio * DRIFT * distance, y: THROWER_Y - distance };
};

/** The swipe that lands at `target` (the inverse of `landingPoint`), for bots and tests. */
export const swipeToLand = (target: Point): CupAction => {
  const distance = clamp(THROWER_Y - target.y, MIN_DISTANCE + 19, MIN_DISTANCE + DISTANCE_SPAN);
  const ratio = clamp((target.x - TABLE_WIDTH / 2) / (DRIFT * distance), -0.99, 0.99);
  const length = 100;
  return {
    type: "swipe",
    dx: length * ratio,
    dy: -length * Math.sqrt(1 - ratio * ratio),
    speed: ((distance - MIN_DISTANCE) / DISTANCE_SPAN) * FULL_SPEED,
  };
};

export const onTable = (point: Point): boolean =>
  point.x >= 0 && point.x <= TABLE_WIDTH && point.y >= 0 && point.y <= TABLE_DEPTH;

/** The standing cup nearest to a point, with its distance. */
export const nearestCup = (
  cups: readonly Cup[],
  point: Point,
): { cup: Cup; distance: number } | null => {
  let best: { cup: Cup; distance: number } | null = null;
  for (const cup of cups) {
    const distance = Math.hypot(cup.x - point.x, cup.y - point.y);
    if (best === null || distance < best.distance) best = { cup, distance };
  }
  return best;
};

export interface Landing {
  readonly kind: TossKind;
  /** The cup the ball dropped into, else null. */
  readonly cup: Cup | null;
}

const drops = (cups: readonly Cup[], point: Point): Cup | null => {
  const near = nearestCup(cups, point);
  return near !== null && near.distance <= CUP_IN ? near.cup : null;
};

/**
 * Judges a landing against the standing cups. Only the nearest cup is tested. Inside the rim zone
 * the ball is deflected 6 units in a direction rolled from the seeded generator and tested once more.
 */
export const judgeLanding = (cups: readonly Cup[], point: Point, rng: Rng): Landing => {
  if (!onTable(point)) return { kind: "off", cup: null };
  const direct = drops(cups, point);
  if (direct) return { kind: "splash", cup: direct };
  const near = nearestCup(cups, point);
  if (near === null || near.distance > CUP_RIM) return { kind: "table", cup: null };
  const turn = rng.float(0, 2 * Math.PI);
  const pushed = { x: point.x + Math.cos(turn) * RIM_PUSH, y: point.y + Math.sin(turn) * RIM_PUSH };
  const second = onTable(pushed) ? drops(cups, pushed) : null;
  return second ? { kind: "rim-in", cup: second } : { kind: "rim-out", cup: null };
};

/** The mark a table landing leaves after its forward hop (for the view). */
export const hopPoint = (point: Point): Point => ({ x: point.x, y: point.y - TABLE_HOP });

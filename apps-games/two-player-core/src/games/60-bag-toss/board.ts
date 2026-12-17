import type { Rng } from "@web-games/kit";
import { clamp } from "../../kits/aim";
import { stepWorld } from "../../kits/physics/step";
import { addCircle, createWorld } from "../../kits/physics/world";
import type { Seat } from "../../match/seats";
import {
  BAG_FRICTION,
  BAG_RADIUS,
  BAG_RESTITUTION,
  BOARD_HALF_LENGTH,
  BOARD_HALF_WIDTH,
  DECELERATION,
  DISTANCE_SPAN,
  DRIFT,
  DT,
  FAR_END,
  FULL_SPEED,
  HOLE_MAX_SPEED,
  HOLE_RADIUS,
  LINE_Y,
  MIN_SPEED,
  MIN_SWIPE,
  NEAR_END,
  SLIDE_SPEED,
} from "./constants";
import type { Bag, BagAction, TossResult } from "./types";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** +1 when the seat throws towards positive y (seat 2), -1 when towards negative y (seat 1). */
export const throwSign = (seat: Seat): 1 | -1 => (seat === "p1" ? -1 : 1);

export const swipeLength = (action: BagAction): number => Math.hypot(action.dx, action.dy);

/** A swipe counts when it is finite, goes up, and is long and fast enough. */
export const isSwipe = (action: unknown): action is BagAction => {
  if (action === null || typeof action !== "object") return false;
  const { type, dx, dy, speed } = action as Partial<BagAction>;
  if (type !== "swipe") return false;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(speed)) return false;
  return (
    (dy as number) < 0 &&
    Math.hypot(dx as number, dy as number) >= MIN_SWIPE &&
    (speed as number) >= MIN_SPEED
  );
};

const speedShare = (speed: number): number => clamp(speed / FULL_SPEED, 0, 1);

/** Distance from the seat's foul line to where the bag lands: a pure function of the swipe speed. */
export const throwDistance = (speed: number): number =>
  NEAR_END + DISTANCE_SPAN * speedShare(speed);

/** Where a swipe lands in the world frame. The seat's right is world +x for seat 1 and -x for seat 2. */
export const landingOf = (seat: Seat, action: BagAction): Point => {
  const distance = throwDistance(action.speed);
  const side = (action.dx / swipeLength(action)) * DRIFT * distance;
  return {
    x: seat === "p1" ? side : -side,
    y: LINE_Y * -throwSign(seat) + throwSign(seat) * distance,
  };
};

/** The swipe that lands at `target` (the inverse of `landingOf`), for bots and tests. */
export const swipeToLand = (seat: Seat, target: Point): BagAction => {
  const sign = throwSign(seat);
  const distance = clamp((target.y + LINE_Y * sign) * sign, NEAR_END + 12, FAR_END + 4);
  const ratio = clamp(((seat === "p1" ? 1 : -1) * target.x) / (DRIFT * distance), -0.99, 0.99);
  return {
    type: "swipe",
    dx: 100 * ratio,
    dy: -100 * Math.sqrt(1 - ratio * ratio),
    speed: ((distance - NEAR_END) / DISTANCE_SPAN) * FULL_SPEED,
  };
};

/** The speed a thrown bag starts sliding at, along the throw direction. */
export const slideSpeed = (action: BagAction): number => SLIDE_SPEED * speedShare(action.speed);

export const onBoard = (point: Point): boolean =>
  Math.abs(point.x) <= BOARD_HALF_WIDTH && Math.abs(point.y) <= BOARD_HALF_LENGTH;

/** Why a landing at `point` is not on the board: short of it, past it, or over a rail. */
export const missKind = (seat: Seat, point: Point): TossResult => {
  if (Math.abs(point.x) > BOARD_HALF_WIDTH) return "side";
  return point.y * throwSign(seat) < 0 ? "short" : "long";
};

const speedOf = (bag: Bag): number => Math.hypot(bag.vx, bag.vy);

export const inHoleRange = (bag: Bag): boolean =>
  Math.hypot(bag.x, bag.y) <= HOLE_RADIUS && speedOf(bag) <= HOLE_MAX_SPEED;

const dropIn = (bag: Bag): Bag => ({ ...bag, vx: 0, vy: 0, hole: true });

/** Slows a sliding bag by the constant deceleration; it stops at zero and never reverses. */
const slowed = (bag: Bag): Bag => {
  const speed = speedOf(bag);
  if (speed === 0) return bag;
  const next = Math.max(0, speed - DECELERATION * DT);
  return { ...bag, vx: (bag.vx / speed) * next, vy: (bag.vy / speed) * next };
};

/** True when a moving bag is close enough to another bag that the physics kit has to resolve it. */
const crowded = (bags: readonly Bag[]): boolean => {
  for (let i = 0; i < bags.length; i += 1) {
    const a = bags[i] as Bag;
    for (let j = i + 1; j < bags.length; j += 1) {
      const b = bags[j] as Bag;
      const reach = 2 * BAG_RADIUS + (speedOf(a) + speedOf(b)) * DT * 2;
      if (Math.hypot(a.x - b.x, a.y - b.y) < reach) return true;
    }
  }
  return false;
};

/** Moves the loose bags one step with the physics kit (circles, restitution 0.3, high friction). */
const collide = (bags: readonly Bag[], rng: Rng): Bag[] => {
  const world = createWorld({ seed: "bag-toss", rng, substeps: 2, restThreshold: 1 });
  const bodies = bags.map((bag) =>
    addCircle(world, "dynamic", BAG_RADIUS, {
      x: bag.x,
      y: bag.y,
      vx: bag.vx,
      vy: bag.vy,
      restitution: BAG_RESTITUTION,
      friction: BAG_FRICTION,
    }),
  );
  stepWorld(world);
  return bags.map((bag, i) => {
    const body = bodies[i] as (typeof bodies)[number];
    return { ...bag, x: body.x, y: body.y, vx: body.vx, vy: body.vy };
  });
};

/**
 * One fixed step of the board: every loose bag slows, bags that meet push each other (physics
 * kit), a bag over the hole at 14 units a second or less drops in, a bag whose centre crosses the
 * board edge falls off. Bags already in the hole stay put.
 */
export const stepBags = (bags: readonly Bag[], rng: Rng): Bag[] => {
  const loose = bags.filter((bag) => !bag.hole).map(slowed);
  const moved = crowded(loose)
    ? collide(loose, rng)
    : loose.map((bag) => ({ ...bag, x: bag.x + bag.vx * DT, y: bag.y + bag.vy * DT }));
  const settled = moved
    .filter((bag) => onBoard(bag))
    .map((bag) => (inHoleRange(bag) ? dropIn(bag) : bag));
  return [...bags.filter((bag) => bag.hole), ...settled].sort((a, b) => a.id - b.id);
};

/** True when no loose bag is still sliding. */
export const atRest = (bags: readonly Bag[]): boolean =>
  bags.every((bag) => bag.hole || speedOf(bag) === 0);

/** Runs the board until everything is at rest (for bots that look ahead); returns the bags. */
export const settle = (bags: readonly Bag[], rng: Rng, limit = 600): Bag[] => {
  let next = [...bags];
  for (let i = 0; i < limit && !atRest(next); i += 1) next = stepBags(next, rng);
  return next;
};

/** The bag a swipe throws, or the reason it never reaches the board. */
export const throwBag = (
  seat: Seat,
  action: BagAction,
  id: number,
): { readonly bag: Bag | null; readonly point: Point; readonly result: TossResult } => {
  const point = landingOf(seat, action);
  if (!onBoard(point)) return { bag: null, point, result: missKind(seat, point) };
  const speed = slideSpeed(action);
  const raw: Bag = {
    id,
    seat,
    x: point.x,
    y: point.y,
    vx: 0,
    vy: speed * throwSign(seat),
    hole: false,
  };
  const bag = inHoleRange(raw) ? dropIn(raw) : raw;
  return { bag, point, result: bag.hole ? "hole" : "board" };
};

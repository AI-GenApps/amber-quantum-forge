import type { Rng } from "@web-games/kit";
import type { ReactionLevel } from "../../bot/reactor";
import type { LevelTable } from "../../bot/types";
import { closestOnSegment } from "../../kits/physics/math";
import { HOLE_RADIUS, PULL_RANGE } from "./constants";
import type { Mover, Point, StarCatcherView } from "./types";

/** How a bot level steers: noise, the clearance it keeps from holes, how fast it turns, what it plans. */
export interface SteerLevel {
  /** Steering noise as a fraction of full stick. */
  readonly noise: number;
  /** Clearance kept from a hole's edge on the way to the star; below 0 the bot ignores holes. */
  readonly margin: number;
  /** Share of the way to the wanted stick it turns per step (small is a slow turn). */
  readonly turn: number;
  /** Distance from a hole's centre within which the bot brakes (easy) or backs away. */
  readonly brake: number;
  /** Plans around the pull and gives up a contested star behind a hole. */
  readonly plans: boolean;
}

export const STAR_STEER: LevelTable<SteerLevel> = {
  1: { noise: 0.15, margin: -1, turn: 0.08, brake: HOLE_RADIUS + 10, plans: false },
  2: { noise: 0.07, margin: 12, turn: 0.2, brake: HOLE_RADIUS + 4, plans: false },
  3: { noise: 0.02, margin: 10, turn: 0.55, brake: HOLE_RADIUS + 3, plans: true },
};

/** Reaction after the star appears: about 0.4 s, 0.25 s and 0.12 s (never under the adapter's 8 steps). */
export const STAR_REACTION: LevelTable<ReactionLevel> = {
  1: { meanTicks: 24, spreadTicks: 6, lapse: 0.05 },
  2: { meanTicks: 15, spreadTicks: 4, lapse: 0.02 },
  3: { meanTicks: 8, spreadTicks: 2, lapse: 0 },
};

export const MIDDLE = (view: StarCatcherView): Point => ({ x: view.width / 2, y: view.height / 2 });

const unit = (from: Point, to: Point): Point => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return length === 0
    ? { x: 0, y: 0 }
    : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

const away = (from: Mover, hole: Mover): Point => unit(hole, from);

/** The hole in the way of a straight run to `target`, the nearest one that comes within `clearance`. */
export const blocker = (
  from: Point,
  target: Point,
  holes: readonly Mover[],
  clearance: number,
): Mover | null => {
  let found: Mover | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const hole of holes) {
    const closest = closestOnSegment(hole.x, hole.y, from.x, from.y, target.x, target.y);
    const gap = Math.hypot(closest.x - hole.x, closest.y - hole.y);
    const along = Math.hypot(closest.x - from.x, closest.y - from.y);
    if (gap < HOLE_RADIUS + clearance && along < nearest) {
      found = hole;
      nearest = along;
    }
  }
  return found;
};

/** Where to head: the target itself, or a point beside the blocking hole when one is in the way. */
export const waypoint = (view: StarCatcherView, target: Point, setting: SteerLevel): Point => {
  if (setting.margin < 0) return target;
  const hole = blocker(view.own, target, view.holes, setting.margin);
  if (hole === null) return target;
  const closest = closestOnSegment(hole.x, hole.y, view.own.x, view.own.y, target.x, target.y);
  const side = unit(hole, closest);
  const offset = HOLE_RADIUS + setting.margin + 2;
  const sideways = side.x === 0 && side.y === 0 ? { x: 1, y: 0 } : side;
  return { x: hole.x + sideways.x * offset, y: hole.y + sideways.y * offset };
};

/** True when a hole sits between the bot and the star and the rival is closer to the star. */
export const contested = (view: StarCatcherView, target: Point): boolean => {
  if (blocker(view.own, target, view.holes, 0) === null) return false;
  return (
    Math.hypot(view.rival.x - target.x, view.rival.y - target.y) <
    Math.hypot(view.own.x - target.x, view.own.y - target.y)
  );
};

/**
 * The stick wanted in the world of the view (y down): toward `target` around holes, backing off
 * a hole it is too close to, with noise. Zero means let go.
 */
export const wanted = (
  view: StarCatcherView,
  target: Point,
  setting: SteerLevel,
  rng: Rng,
): Point => {
  const near = view.holes.find(
    (hole) => Math.hypot(hole.x - view.own.x, hole.y - view.own.y) < setting.brake,
  );
  if (near) {
    return setting.plans || setting.margin >= 0 ? away(view.own, near) : { x: 0, y: 0 };
  }
  const aim = waypoint(view, target, setting);
  let heading = unit(view.own, aim);
  if (setting.plans) {
    for (const hole of view.holes) {
      const gap = Math.hypot(hole.x - view.own.x, hole.y - view.own.y);
      if (gap < PULL_RANGE) {
        const push = away(view.own, hole);
        heading = { x: heading.x + push.x * 0.25, y: heading.y + push.y * 0.25 };
      }
    }
  }
  const x = heading.x + rng.float(-setting.noise, setting.noise);
  const y = heading.y + rng.float(-setting.noise, setting.noise);
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
};

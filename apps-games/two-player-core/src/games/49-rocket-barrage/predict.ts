import { CANCEL_DISTANCE, COIN_DISTANCE, HIT_DISTANCE } from "./constants";
import {
  advanceRocket,
  aimDirection,
  distance,
  headingAt,
  launchFrom,
  type Point,
  wheelX,
} from "./flight";
import type { BarrageView } from "./types";

type Flyer = { x: number; y: number; vx: number; vy: number; bounced: boolean };

/** The positions a rocket will have on each later step, until it leaves the field (the core's own flight rule). */
export const pathOf = (start: Flyer, limit = 400): Point[] => {
  const path: Point[] = [];
  let rocket: Flyer | null = start;
  while (path.length < limit) {
    rocket = advanceRocket(rocket);
    if (rocket === null) break;
    path.push({ x: rocket.x, y: rocket.y });
  }
  return path;
};

/** The rocket the viewing seat would launch if it fired at `fireTick`, in the seat's own frame. */
export const myShot = (view: BarrageView, fireTick: number): Point[] => {
  const heading = headingAt(view.me.headingStart, fireTick);
  const wheel = { x: wheelX(view.me.phase, fireTick), y: view.me.y };
  return pathOf(launchFrom(0, view.you, wheel, aimDirection(heading)));
};

/**
 * Closest approach of a path (step k after firing is `path[k - 1]`) to the rival wheel, which
 * the bot believes sits on its sine `lag` steps behind where it really is.
 */
export const wheelMiss = (
  view: BarrageView,
  path: readonly Point[],
  fireTick: number,
  lag: number,
): number => {
  let best = Number.POSITIVE_INFINITY;
  path.forEach((point, index) => {
    const wheel = { x: wheelX(view.rival.phase, fireTick + index + 1 - lag), y: view.rival.y };
    best = Math.min(best, distance(point, wheel));
  });
  return best;
};

/** True when the path crosses the coin (the coin must be on the field now). */
export const takesCoin = (view: BarrageView, path: readonly Point[]): boolean =>
  view.coin !== null &&
  path.some((point) => distance(point, view.coin as Point) <= COIN_DISTANCE - 1);

/** An enemy rocket that will hit the viewing seat's wheel if nothing stops it. */
export const threatens = (view: BarrageView, enemy: BarrageView["rockets"][number]): boolean =>
  pathOf(enemy).some(
    (point, index) =>
      distance(point, { x: wheelX(view.me.phase, view.tick + index + 1), y: view.me.y }) <=
      HIT_DISTANCE,
  );

/** True when a shot fired at `fireTick` meets an incoming rocket that threatens the seat, and cancels it. */
export const cancelsThreat = (
  view: BarrageView,
  path: readonly Point[],
  fireTick: number,
): boolean => {
  const lead = fireTick - view.tick;
  return view.rockets
    .filter((rocket) => !rocket.mine && threatens(view, rocket))
    .some((rocket) => {
      const enemy = pathOf(rocket);
      return path.some((point, index) => {
        const there = enemy[lead + index];
        return there !== undefined && distance(point, there) <= CANCEL_DISTANCE + 1;
      });
    });
};

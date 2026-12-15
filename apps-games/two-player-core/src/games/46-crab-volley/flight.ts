import type { Seat } from "../../match/seats";
import {
  COURT_L,
  COURT_W,
  DT,
  GRAVITY,
  HIT_BASE_SPEED,
  HIT_RUN_SPEED,
  HIT_VZ,
  HIT_Z,
  NET_Y,
  NET_Z,
  SIDE_FACTOR,
} from "./constants";
import type { Ball } from "./types";

/** One fixed step of the ball: straight on the sand plane, gravity in z. No bounce. */
export const stepBall = (ball: Ball): Ball => {
  const vz = ball.vz - GRAVITY * DT;
  return {
    ...ball,
    x: ball.x + ball.vx * DT,
    y: ball.y + ball.vy * DT,
    z: ball.z + vz * DT,
    vz,
  };
};

export const crossesNet = (from: Ball, to: Ball): boolean => from.y < NET_Y !== to.y < NET_Y;

export const isOutside = (x: number, y: number): boolean =>
  x < 0 || x > COURT_W || y < 0 || y > COURT_L;

/** Which seat owns the half that contains `y` (seat 1 below the net line, seat 2 above). */
export const halfOwner = (y: number): Seat => (y < NET_Y ? "p2" : "p1");

/** True once `y` is on the far side of the net as seen from `seat`'s own half. */
export const pastNet = (seat: Seat, y: number): boolean => (seat === "p1" ? y < NET_Y : y > NET_Y);

/** The hit: over the net toward the rival, harder for a running crab, sideways by the contact offset. */
export const launch = (ball: Ball, crabX: number, speedFraction: number, dir: 1 | -1): Ball => ({
  ...ball,
  vx: SIDE_FACTOR * (ball.x - crabX),
  vy: dir * (HIT_BASE_SPEED + HIT_RUN_SPEED * speedFraction),
  vz: HIT_VZ,
});

export interface Spot {
  /** Steps from now. */
  readonly t: number;
  readonly x: number;
  readonly y: number;
}

export interface Forecast {
  /** True when the ball crosses the net too low and drops there. */
  readonly net: boolean;
  readonly landing: Spot;
  /** First step the ball is low enough (and falling) for a crab to hit it, or null. */
  readonly contact: Spot | null;
}

const MAX_FORECAST_STEPS = 600;

/** Flies the ball forward with the core's own step until it comes down. Pure; bots use it too. */
export const forecast = (ball: Ball): Forecast => {
  let now = ball;
  let contact: Spot | null = null;
  for (let t = 1; t <= MAX_FORECAST_STEPS; t += 1) {
    const next = stepBall(now);
    if (crossesNet(now, next) && next.z < NET_Z) {
      return { net: true, landing: { t, x: next.x, y: next.y }, contact };
    }
    if (contact === null && next.z < HIT_Z && next.vz < 0) {
      contact = { t, x: next.x, y: next.y };
    }
    if (next.z <= 0) return { net: false, landing: { t, x: next.x, y: next.y }, contact };
    now = next;
  }
  return { net: false, landing: { t: MAX_FORECAST_STEPS, x: now.x, y: now.y }, contact };
};

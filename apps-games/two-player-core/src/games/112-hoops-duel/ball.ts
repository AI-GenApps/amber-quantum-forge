import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import {
  BOARD_BOUNCE,
  BOARD_GAP,
  BOARD_HALF,
  BOARD_Z,
  COURT_L,
  COURT_W,
  DT,
  GRAVITY,
  GROUND_DECEL,
  HOOP_BOTTOM,
  HOOP_TOP,
  MID_Y,
  RIM_R,
  RING_Z,
  SCORE_R,
  SHOT_UNDER,
  SHOT_Z,
  SPREAD_BASE,
  SPREAD_PER_SPEED,
  SPREAD_PER_UNIT,
  Z_BOUNCE,
  Z_REST,
} from "./constants";
import type { Ball, Player } from "./types";

/** The hoop a seat shoots at: the far one. */
export const hoopOf = (seat: Seat): { readonly x: number; readonly y: number } =>
  seat === "p1" ? HOOP_TOP : HOOP_BOTTOM;

/** The seat that owns the half containing `y` (seat 1 from the centre line down). */
export const halfOwner = (y: number): Seat => (y >= MID_Y ? "p1" : "p2");

export const restingBall = (x: number, y: number): Ball => ({
  x,
  y,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  holder: null,
  held: 0,
  shooter: null,
  shotAge: 0,
  inFlight: false,
});

/** The spread of a shot, in units: 1.5 plus 0.06 per unit of distance plus 0.08 per unit of speed. */
export const spreadOf = (distance: number, speed: number): number =>
  SPREAD_BASE + SPREAD_PER_UNIT * distance + SPREAD_PER_SPEED * speed;

/** Steps of flight for a shot over `distance` units. */
export const flightSteps = (distance: number): number =>
  Math.max(1, Math.round((0.75 + distance / 150) / DT));

/**
 * The shot: the arc that would pass down through the ring exactly at a point `spread` units
 * from its centre, in a seeded random direction and distance up to the spread. The vertical speed is
 * solved for the core's own step, so the ball really arrives there.
 */
export const shoot = (seat: Seat, from: Player, forced: boolean, rng: Rng): Ball => {
  const hoop = hoopOf(seat);
  const distance = Math.hypot(hoop.x - from.x, hoop.y - from.y);
  const speed = Math.hypot(from.vx, from.vy);
  const spread = spreadOf(distance, speed) * (forced ? 2 : 1);
  const angle = rng.float(0, 2 * Math.PI);
  const reach = spread * Math.sqrt(rng.next());
  const tx = hoop.x + Math.cos(angle) * reach;
  const ty = hoop.y + Math.sin(angle) * reach;
  const n = flightSteps(distance);
  const time = n * DT;
  const vz = (RING_Z - SHOT_UNDER - SHOT_Z + (GRAVITY * DT * DT * n * (n + 1)) / 2) / time;
  return {
    x: from.x,
    y: from.y,
    z: SHOT_Z,
    vx: (tx - from.x) / time,
    vy: (ty - from.y) / time,
    vz,
    holder: null,
    held: 0,
    shooter: seat,
    shotAge: 0,
    inFlight: true,
  };
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** What the ball did in one step: a basket for a seat, a rim hit, or nothing special. */
export interface Flight {
  readonly ball: Ball;
  readonly scored: Seat | null;
}

/** The ring at `hoop`: the ball passed down through its plane at (x, y). */
const atRing = (ball: Ball, hoop: { x: number; y: number }, x: number, y: number): Ball => {
  const dx = x - hoop.x;
  const dy = y - hoop.y;
  const gap = Math.hypot(dx, dy);
  const away = gap === 0 ? { x: 0, y: 0 } : { x: dx / gap, y: dy / gap };
  const speed = Math.max(10, Math.hypot(ball.vx, ball.vy) * 0.5);
  return {
    ...ball,
    x,
    y,
    z: RING_Z,
    vx: away.x * speed,
    vy: away.y * speed,
    vz: Math.max(15, Math.abs(ball.vz) * 0.5),
    inFlight: false,
  };
};

/** Each ring with the seat that scores in it and the plane of the backboard behind it. */
const RINGS = [
  { hoop: HOOP_TOP, seat: "p1" as Seat, plane: HOOP_TOP.y - BOARD_GAP, side: 1 },
  { hoop: HOOP_BOTTOM, seat: "p2" as Seat, plane: HOOP_BOTTOM.y + BOARD_GAP, side: -1 },
] as const;

/** The board: a ball above the board height that crosses its plane is thrown back. */
const boardHit = (before: Ball, after: Ball): Ball => {
  for (const { hoop, plane, side } of RINGS) {
    // side 1: the board is toward y = 0 (the ball travels to smaller y); -1: toward y = court length
    const crossed =
      side === 1 ? before.y > plane && after.y <= plane : before.y < plane && after.y >= plane;
    if (crossed && after.z > BOARD_Z && Math.abs(after.x - hoop.x) <= BOARD_HALF) {
      return { ...after, y: plane + side * 0.01, vy: 0 - after.vy * BOARD_BOUNCE, inFlight: false };
    }
  }
  return after;
};

/** One fixed step of a loose or flying ball: gravity, bounce, rolling, board, ring and out of bounds. */
export const flyBall = (ball: Ball): Flight => {
  const vz = ball.vz - GRAVITY * DT;
  let next: Ball = {
    ...ball,
    x: ball.x + ball.vx * DT,
    y: ball.y + ball.vy * DT,
    z: ball.z + vz * DT,
    vz,
    shotAge: ball.shooter === null ? 0 : ball.shotAge + 1,
  };
  next = boardHit(ball, next);
  if (ball.z >= RING_Z && next.z < RING_Z && next.vz < 0) {
    const fraction = (ball.z - RING_Z) / (ball.z - next.z);
    const x = ball.x + fraction * (next.x - ball.x);
    const y = ball.y + fraction * (next.y - ball.y);
    for (const entry of RINGS) {
      const gap = Math.hypot(x - entry.hoop.x, y - entry.hoop.y);
      if (gap <= SCORE_R) {
        return {
          ball: { ...next, x: entry.hoop.x, y: entry.hoop.y, z: RING_Z, vx: 0, vy: 0, vz: 0 },
          scored: entry.seat,
        };
      }
      if (gap <= RIM_R) return { ball: atRing(next, entry.hoop, x, y), scored: null };
    }
  }
  if (next.z <= 0) {
    const rest = Math.abs(next.vz) * Z_BOUNCE < Z_REST;
    next = { ...next, z: 0, vz: rest ? 0 : Math.abs(next.vz) * Z_BOUNCE, inFlight: false };
  }
  if (next.z === 0) {
    const speed = Math.hypot(next.vx, next.vy);
    const slowed = Math.max(0, speed - GROUND_DECEL * DT);
    const scale = speed === 0 ? 0 : slowed / speed;
    next = { ...next, vx: next.vx * scale, vy: next.vy * scale };
  }
  if (next.x < 0 || next.x > COURT_W || next.y < 0 || next.y > COURT_L) {
    // a miss that leaves the court comes back to the nearest line point as a loose ball
    next = {
      ...restingBall(clamp(next.x, 0, COURT_W), clamp(next.y, 0, COURT_L)),
      shooter: next.shooter,
      shotAge: next.shotAge,
    };
  }
  return { ball: next, scored: null };
};

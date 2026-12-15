import {
  COURT_W,
  GRAVITY,
  HOOP_BOTTOM,
  HOOP_TOP,
  MID_Y,
  PLAYER_R,
  PLAYER_SPEED,
} from "./constants";
import type { HoopsView } from "./types";

export interface Vec {
  readonly x: number;
  readonly y: number;
}

export interface HoopsBotLevel {
  /** Steps the bot reads the court late (0.35 s, 0.2 s, 0.1 s). */
  readonly delay: number;
  /** Noise on the heading scores, as a fraction of their spread. */
  readonly noise: number;
  /** It shoots once this close to the far hoop (infinite: as soon as it has the ball). */
  readonly shootRange: number;
  /** Whether it stops dead before it lifts its thumb. */
  readonly stops: boolean;
  /** Whether it runs to the likely landing spot of a rival's missed shot. */
  readonly rebounds: boolean;
}

/** In the viewing seat's frame the seat's own half is the bottom and the far hoop is at the top. */
export const FAR_HOOP: Vec = HOOP_TOP;
export const OWN_HOOP: Vec = HOOP_BOTTOM;
export const HOME: Vec = { x: COURT_W / 2, y: 140 };
/** The distance from the far hoop the hard bot shoots from: a stopped shot lands inside the score radius. */
export const BEST_RANGE = 24;
/** Steps the hard bot stands still before it shoots, so its speed is zero at the release. */
export const STOP_TICKS = 12;

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a ball in the air comes down, flying on in a straight line. */
export const landingSpot = (view: HoopsView): Vec => {
  const { ball } = view;
  const time = (ball.vz + Math.sqrt(ball.vz * ball.vz + 2 * GRAVITY * ball.z)) / GRAVITY;
  return { x: ball.x + ball.vx * time, y: ball.y + ball.vy * time };
};

/** Keeps a target inside the bot's own half where a player without the ball can stand. */
export const inHalf = (v: Vec): Vec => ({
  x: Math.min(COURT_W - PLAYER_R, Math.max(PLAYER_R, v.x)),
  y: Math.min(190 - PLAYER_R, Math.max(MID_Y + 1, v.y)),
});

/** Where a bot without the ball wants to be. */
export const targetOf = (view: HoopsView, level: HoopsBotLevel): Vec => {
  const { ball } = view;
  if (ball.holder === null && !ball.inFlight && ball.y >= MID_Y) {
    // run onto the ball, leading it by a moment when it still rolls
    return { x: ball.x + ball.vx * 0.2, y: ball.y + ball.vy * 0.2 };
  }
  if (ball.holder === null && ball.inFlight && ball.shooter !== view.you && level.rebounds) {
    return inHalf(landingSpot(view));
  }
  return HOME;
};

/** Spots tried round the far hoop, as angles turned from the line through the player. */
const SPOT_TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];
/** A shooting spot nearer than this to the rival would be blocked by its body. */
const CLEAR = 18;

/**
 * Where a carrier wants to go: a spot on a circle round the far hoop (the shooting range), the one
 * that is nearest to it among those the rival does not stand on.
 */
export const spotOf = (view: HoopsView, level: HoopsBotLevel): Vec => {
  if (!Number.isFinite(level.shootRange)) return view.me;
  const range = level.stops ? BEST_RANGE : level.shootRange - 2;
  const base = Math.atan2(view.me.y - FAR_HOOP.y, view.me.x - FAR_HOOP.x);
  let best: Vec = view.me;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const turn of SPOT_TURNS) {
    const spot = {
      x: Math.min(
        COURT_W - PLAYER_R,
        Math.max(PLAYER_R, FAR_HOOP.x + Math.cos(base + turn) * range),
      ),
      y: FAR_HOOP.y + Math.sin(base + turn) * range,
    };
    const cost = distance(view.me, spot) + (distance(view.rival, spot) < CLEAR ? 80 : 0);
    if (cost < bestCost) {
      bestCost = cost;
      best = spot;
    }
  }
  return best;
};

export const speedOfPlayer = (view: HoopsView): number => Math.hypot(view.me.vx, view.me.vy);

export const FULL_SPEED = PLAYER_SPEED;

import type { Point, Size } from "@web-games/two-player-core";
import {
  BALL_RADIUS,
  CENTRE_Y,
  type GatorView,
  HIT_RADIUS,
  NECK_BACK_TICKS,
  NECK_OUT_TICKS,
  TABLE_WIDTH,
} from "@web-games/two-player-core/games/70-gobble-gators";

/** Room kept under the pool for the gator's body and the hint. */
const GATOR_ROOM = 100;

export interface PoolLayout {
  /** Pixels per table unit. */
  readonly scale: number;
  readonly left: number;
  /** Pixel y of the pool's centre line, one ball radius below the score bar. */
  readonly centre: number;
  /** Pixel y of the pool's far wall, which is above the seat's region (the rival's half). */
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
}

/**
 * Seat 1's half of the pool is the bottom half of the table. In a seat's own frame the centre line
 * sits one ball radius below the score bar, so every ball of the own half shows whole.
 */
export const poolLayout = (size: Size, online = false): PoolLayout => {
  if (online) {
    const centre = (size.height - 42) / 2;
    const scale = Math.min((size.width - 16) / TABLE_WIDTH, centre / (CENTRE_Y + 104));
    const width = TABLE_WIDTH * scale;
    return {
      centre,
      scale,
      width,
      left: (size.width - width) / 2,
      top: centre - CENTRE_Y * scale,
      bottom: centre + CENTRE_Y * scale,
    };
  }
  const scale = Math.min(
    (size.width - 16) / TABLE_WIDTH,
    (size.height - GATOR_ROOM) / (CENTRE_Y + BALL_RADIUS),
  );
  const width = TABLE_WIDTH * scale;
  const centre = BALL_RADIUS * scale;
  return {
    scale,
    left: (size.width - width) / 2,
    centre,
    top: centre - CENTRE_Y * scale,
    bottom: centre + CENTRE_Y * scale,
    width,
  };
};

/** A table position in a seat's own frame, as a pixel point in the seat's region. */
export const toPixel = (layout: PoolLayout, point: Point): Point => ({
  x: layout.left + point.x * layout.scale,
  y: layout.centre + (point.y - CENTRE_Y) * layout.scale,
});

/** The ball of the seat's own half nearest to a touch, within the finger radius, else null. */
export const pickBall = (layout: PoolLayout, view: GatorView, point: Point): number | null => {
  const reachPx = Math.max(HIT_RADIUS, HIT_RADIUS * layout.scale);
  let best: number | null = null;
  let bestDistance = reachPx;
  for (const ball of view.balls) {
    if (!ball.inMyHalf || ball.claimed) continue;
    const at = toPixel(layout, ball);
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance <= bestDistance) {
      best = ball.id;
      bestDistance = distance;
    }
  }
  return best;
};

/** How far the neck has stretched toward its prey, 0 (home) to 1 (the ball is in the jaws). */
export const stretch = (phase: "idle" | "out" | "back", cooldown: number): number => {
  if (phase === "idle") return 0;
  const age = NECK_OUT_TICKS + NECK_BACK_TICKS - cooldown;
  return phase === "out"
    ? (age + 1) / NECK_OUT_TICKS
    : Math.max(0, 1 - (age - NECK_OUT_TICKS + 1) / NECK_BACK_TICKS);
};

export const ballRadiusPx = (layout: PoolLayout): number => BALL_RADIUS * layout.scale;

import { BALL_RADIUS, PADDLE_HH, PADDLE_Y, RAMP_TICKS } from "./constants";
import { advance } from "./field";
import type { Ball, BallView, Brick, RallyEvent } from "./types";

/** The y at which a ball's centre touches the own paddle's face (own frame). */
export const OWN_LINE = PADDLE_Y - PADDLE_HH - BALL_RADIUS;
/** Where the rival's paddle would return the ball in the prediction (own frame). */
export const RIVAL_LINE = 160 - OWN_LINE;

export interface Arrival {
  /** Steps from now until the ball reaches the own paddle line. */
  readonly ticks: number;
  readonly x: number;
  readonly vx: number;
  readonly vy: number;
}

/**
 * The pure ball-flight function: runs the ball through the same walls and bricks as the real step
 * (bricks break in a private copy) until it reaches the own paddle line. A ball that reaches the
 * far end is assumed to come straight back off the rival's paddle. Own frame, so it serves both
 * seats. Returns null for a ball waiting for its serve or one that does not arrive in `horizon` steps.
 */
export const arrivalAt = (
  ball: BallView,
  bricks: readonly Brick[],
  horizon = 360,
): Arrival | null => {
  if (!ball.live) return null;
  let flying: Ball = { ...ball, out: 0, toward: "p1", ramp: RAMP_TICKS };
  const copy = bricks.map((brick) => ({ ...brick }));
  const events: RallyEvent[] = [];
  for (let ticks = 1; ticks <= horizon; ticks += 1) {
    flying = advance(flying, copy, [], events);
    if (flying.vy < 0 && flying.y <= RIVAL_LINE) flying = { ...flying, vy: -flying.vy };
    if (flying.vy > 0 && flying.y >= OWN_LINE) {
      return { ticks, x: flying.x, vx: flying.vx, vy: flying.vy };
    }
  }
  return null;
};

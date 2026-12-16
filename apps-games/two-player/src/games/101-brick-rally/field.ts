import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  BALL_RADIUS,
  type BallView,
  BRICK_LAYOUT,
  HEIGHT,
  PADDLE_MAX_X,
  PADDLE_MIN_X,
  WIDTH,
} from "@web-games/two-player-core/games/101-brick-rally";

export const SEAT_COLOUR: Readonly<Record<Seat, string>> = { p1: "#ff6b57", p2: "#4f9dff" };

/** The picture of the court for one seat: the 100 by 160 court in the middle of its region. */
export interface CourtFrame {
  /** Pixels per court unit. */
  readonly scale: number;
  /** Visible area in court units; the court sits in the middle of it. */
  readonly wide: number;
  readonly high: number;
  readonly left: number;
  readonly top: number;
  readonly viewBox: string;
}

export const frameFor = ({ width, height }: Size): CourtFrame => {
  const scale = Math.max(0.5, Math.min(width / WIDTH, height / HEIGHT));
  const wide = width / scale;
  const high = height / scale;
  const left = -(wide - WIDTH) / 2;
  const top = -(high - HEIGHT) / 2;
  return { scale, wide, high, left, top, viewBox: `${left} ${top} ${wide} ${high}` };
};

/** A court point as pixels in the seat's region. */
export const toPixel = (frame: CourtFrame, at: Point): Point => ({
  x: (at.x - frame.left) * frame.scale,
  y: (at.y - frame.top) * frame.scale,
});

/** A pixel x in the seat's region as a court x, the paddle's target. */
export const toCourtX = (frame: CourtFrame, pixelX: number): number =>
  frame.left + pixelX / frame.scale;

/** The paddle's x kept inside the slide it has on the court. */
export const slideX = (x: number): number => Math.min(PADDLE_MAX_X, Math.max(PADDLE_MIN_X, x));

/** The two bricks that take two hits sit at the same two spots in every seat's frame. */
export const isGlass = (brick: { x: number; y: number }): boolean =>
  BRICK_LAYOUT.some((b) => b.hits === 2 && b.x === brick.x && b.y === brick.y);

/** Dots behind a moving ball, newest first: three steps back along its velocity. */
export const trailOf = (ball: BallView): readonly Point[] => {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!ball.live || speed < 1) return [];
  const ux = ball.vx / speed;
  const uy = ball.vy / speed;
  const reach = BALL_RADIUS * 1.5;
  return [1, 2, 3].map((k) => ({ x: ball.x - ux * reach * k, y: ball.y - uy * reach * k }));
};

/** Pips for a score out of `target`, filled from the left. */
export const pipsOf = (points: number, target: number): readonly boolean[] =>
  Array.from({ length: target }, (_, i) => i < points);

/** The ball closest to a paddle line, which is the one a paddle or a miss is about. */
export const nearestToEnd = (balls: readonly BallView[]): BallView | null =>
  balls.reduce<BallView | null>((best, ball) => {
    const gap = (b: BallView): number => Math.min(b.y, HEIGHT - b.y);
    return best === null || gap(ball) < gap(best) ? ball : best;
  }, null);

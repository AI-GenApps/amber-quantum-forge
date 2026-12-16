import type { Rng } from "@web-games/kit";
import { otherSeat, type Seat } from "../../match/seats";
import {
  BALL_RADIUS,
  BRICK_LAYOUT,
  CENTER_Y,
  GUARD_TICKS,
  HEIGHT,
  LANES,
  PADDLE_HH,
  PADDLE_HW,
  PADDLE_SPEED,
  PADDLE_Y,
  RAMP_TICKS,
  REBUILD_TICKS,
  RESPAWN_SPEED,
  RESPAWN_TICKS,
  SERVE_ANGLE,
  START_SPEED,
  TARGET_POINTS,
} from "./constants";
import { advance, type PaddleBox, paddleExit } from "./field";
import type { Ball, PaddleState, RallyEvent, RallyState } from "./types";

export const freshBricks = () => BRICK_LAYOUT.map((brick) => ({ ...brick }));

/** Where a paddle sits in the world frame: seat 1 at the bottom, seat 2 at the top. */
export const paddleBox = (seat: Seat, paddle: PaddleState): PaddleBox => ({
  seat,
  x: paddle.x,
  y: seat === "p1" ? PADDLE_Y : HEIGHT - PADDLE_Y,
});

/** A ball in play at the centre lane, heading for `toward` at an angle drawn within 20 degrees. */
export const serveBall = (lane: number, toward: Seat, speed: number, rng: Rng): Ball => {
  const angle = rng.float(-SERVE_ANGLE, SERVE_ANGLE);
  const down = toward === "p1" ? 1 : -1;
  return {
    x: lane,
    y: CENTER_Y,
    vx: Math.sin(angle) * speed,
    vy: down * Math.cos(angle) * speed,
    out: 0,
    toward,
    ramp: RAMP_TICKS,
  };
};

const movePaddle = (paddle: PaddleState): PaddleState => {
  if (!paddle.held) return paddle;
  const reach = PADDLE_SPEED / 60;
  const gap = paddle.tx - paddle.x;
  const x = Math.abs(gap) <= reach ? paddle.tx : paddle.x + Math.sign(gap) * reach;
  return { ...paddle, x };
};

/** A paddle that slid onto a ball sends it back out of its face as a hit. */
const eject = (ball: Ball, box: PaddleBox): Ball => {
  const up = box.seat === "p1" ? -1 : 1;
  const intoPaddle = ball.vy * up < 0 && (ball.y - box.y) * up > 0;
  if (!intoPaddle) return ball;
  const nearX = Math.min(box.x + PADDLE_HW, Math.max(box.x - PADDLE_HW, ball.x));
  const nearY = Math.min(box.y + PADDLE_HH, Math.max(box.y - PADDLE_HH, ball.y));
  if ((ball.x - nearX) ** 2 + (ball.y - nearY) ** 2 >= BALL_RADIUS ** 2) return ball;
  const y = box.y + up * (PADDLE_HH + BALL_RADIUS + 1e-3);
  return { ...ball, y, ...paddleExit(ball, box) };
};

/** The speed a serving ball must at least have: 40 units/s growing to its normal speed over 3 s. */
const rampFloor = (ramp: number): number =>
  RESPAWN_SPEED + (START_SPEED - RESPAWN_SPEED) * Math.min(1, ramp / RAMP_TICKS);

const ramped = (ball: Ball): Ball => {
  if (ball.ramp >= RAMP_TICKS) return ball;
  const ramp = ball.ramp + 1;
  const speed = Math.hypot(ball.vx, ball.vy);
  const floor = rampFloor(ramp);
  const scale = speed < floor ? floor / speed : 1;
  return { ...ball, ramp, vx: ball.vx * scale, vy: ball.vy * scale };
};

const leaderOf = (points: RallyState["points"]): Seat | "draw" =>
  points.p1 === points.p2 ? "draw" : points.p1 > points.p2 ? "p1" : "p2";

/** One fixed step: paddles, both balls, bricks, misses, serves and the finish. */
export const stepState = (state: RallyState, { rng }: { rng: Rng }): RallyState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  const events: RallyEvent[] = [];
  const paddles = { p1: movePaddle(state.paddles.p1), p2: movePaddle(state.paddles.p2) };
  const boxes = [paddleBox("p1", paddles.p1), paddleBox("p2", paddles.p2)];
  const bricks = state.bricks.map((brick) => ({ ...brick }));
  const points = { ...state.points };
  const balls = state.balls.map((ball): Ball => {
    if (ball.out > 0) {
      if (ball.out > 1) return { ...ball, out: ball.out - 1 };
      events.push("respawn");
      const lane = LANES[rng.int(2)] as number;
      return { ...serveBall(lane, ball.toward, RESPAWN_SPEED, rng), ramp: 0 };
    }
    let moved = ramped(ball);
    for (const box of boxes) moved = eject(moved, box);
    moved = advance(moved, bricks, boxes, events);
    if (moved.y > HEIGHT || moved.y < 0) {
      const missed: Seat = moved.y > HEIGHT ? "p1" : "p2";
      points[otherSeat(missed)] += 1;
      events.push("score");
      return { ...moved, vx: 0, vy: 0, out: RESPAWN_TICKS, toward: missed };
    }
    return moved;
  }) as [Ball, Ball];
  let rebuildIn = state.rebuildIn;
  let standing = bricks;
  if (rebuildIn > 0) {
    rebuildIn -= 1;
    if (rebuildIn === 0) {
      standing = freshBricks();
      events.push("rebuild");
    }
  } else if (bricks.every((brick) => brick.hits === 0)) {
    rebuildIn = REBUILD_TICKS;
  }
  let winner: RallyState["winner"] = null;
  if (points.p1 >= TARGET_POINTS || points.p2 >= TARGET_POINTS) winner = leaderOf(points);
  else if (tick >= GUARD_TICKS) winner = leaderOf(points);
  return {
    ...state,
    tick,
    balls: balls as unknown as RallyState["balls"],
    paddles,
    bricks: standing,
    rebuildIn,
    points,
    winner,
    events,
  };
};

import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  DRAW_BAND,
  NUDGE_SIDE,
  NUDGE_SPEED,
  NUDGE_TICK,
  POOL_H,
  POOL_W,
  ROUND_TICKS,
  START_X,
  START_Y,
} from "./constants";
import { stickFromWorld, stickToWorld, toSeat } from "./frame";
import { keepInside, startDash, steerVelocity } from "./swim";
import { stepTable } from "./table";
import type {
  BallAction,
  BallEvent,
  BallState,
  BallView,
  Swimmer,
  SwimmerView,
  Vec,
} from "./types";

const ZERO: Vec = { x: 0, y: 0 };

const startSwimmer = (seat: Seat): Swimmer => ({
  x: START_X,
  y: START_Y[seat],
  vx: 0,
  vy: 0,
  stick: ZERO,
  dashLeft: 0,
  dashHeading: ZERO,
  cooldown: 0,
});

/** A seeded nudge of 8 units per second toward `seat`'s end, leaning a little sideways. */
const nudgeToward = (seat: Seat, rng: Rng): Vec => {
  const side = rng.float(-NUDGE_SIDE, NUDGE_SIDE);
  const along = Math.sqrt(NUDGE_SPEED * NUDGE_SPEED - side * side);
  return { x: side, y: seat === "p1" ? along : 0 - along };
};

/**
 * A fresh round: the ball at rest in the middle, the swimmers at their starts. The ball will
 * drift toward `firstSeat`'s end after a second; the runner alternates that seat between rounds,
 * so neither seat always starts under pressure.
 */
export const initBall = ({ rng, firstSeat }: InitContext): BallState => ({
  tick: 0,
  ball: { x: POOL_W / 2, y: POOL_H / 2, vx: 0, vy: 0 },
  swimmers: { p1: startSwimmer("p1"), p2: startSwimmer("p2") },
  nudge: nudgeToward(firstSeat, rng),
  result: null,
  events: [],
});

const isAction = (action: unknown): action is BallAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, seat } = action as { type?: unknown; seat?: unknown };
  if (seat !== undefined && seat !== "p1" && seat !== "p2") return false;
  if (type === "release" || type === "dash") return true;
  const { x, y } = action as { x?: unknown; y?: unknown };
  return type === "steer" && Number.isFinite(x) && Number.isFinite(y);
};

/** Steer and release work while the round runs; a dash only when it is not cooling down. */
export const isLegalInput = (state: BallState, seat: Seat, action: BallAction): boolean => {
  if (!isAction(action) || (seat !== "p1" && seat !== "p2") || state.result !== null) return false;
  if (action.seat !== undefined && action.seat !== seat) return false;
  return action.type !== "dash" || state.swimmers[seat].cooldown === 0;
};

export const applyInput = (state: BallState, seat: Seat, action: BallAction): BallState => {
  if (!isLegalInput(state, seat, action)) {
    throw new Error(`beach ball: ${seat} cannot send ${String((action as BallAction)?.type)} now`);
  }
  const swimmer = state.swimmers[seat];
  let next: Swimmer;
  if (action.type === "dash") next = startDash(seat, swimmer);
  else {
    const stick = action.type === "release" ? ZERO : stickToWorld(seat, action.x, action.y);
    next = { ...swimmer, stick };
  }
  const events: BallEvent[] =
    action.type === "dash" ? [...state.events, "dash"] : [...state.events];
  return { ...state, swimmers: { ...state.swimmers, [seat]: next }, events };
};

/** Which seat the ball is a goal for: over seat 1's end line is a point for seat 2, and the other way. */
const goalFor = (y: number): Seat | null => {
  if (y > POOL_H) return "p2";
  return y < 0 ? "p1" : null;
};

/** The clock ran out: the seat whose end the ball is farther from wins, unless it is nearly level. */
export const clockResult = (ballY: number): Seat | "draw" => {
  const toP1End = POOL_H - ballY;
  const toP2End = ballY;
  if (Math.abs(toP1End - toP2End) < DRAW_BAND) return "draw";
  return toP1End > toP2End ? "p1" : "p2";
};

/**
 * The velocity a swimmer carries into the pool this step. The pool moves the swimmer by that
 * velocity, so a swimmer at a wall or the middle line is slowed to stop exactly on the boundary.
 */
const swimmerStep = (seat: Seat, swimmer: Swimmer): Swimmer => {
  const moving = steerVelocity(swimmer);
  const inside = keepInside(seat, {
    x: swimmer.x + moving.vx / 60,
    y: swimmer.y + moving.vy / 60,
    vx: moving.vx,
    vy: moving.vy,
  });
  return {
    ...swimmer,
    vx: (inside.x - swimmer.x) * 60,
    vy: (inside.y - swimmer.y) * 60,
    dashLeft: Math.max(0, swimmer.dashLeft - 1),
    cooldown: Math.max(0, swimmer.cooldown - 1),
  };
};

/** One fixed step: swimmers accelerate, the pool moves the ball, then goals and the clock are checked. */
export const stepBall = (state: BallState, { rng }: StepContext): BallState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const moved: PerSeat<Swimmer> = {
    p1: swimmerStep("p1", state.swimmers.p1),
    p2: swimmerStep("p2", state.swimmers.p2),
  };
  const kicked =
    tick === NUDGE_TICK
      ? { ...state.ball, vx: state.ball.vx + state.nudge.x, vy: state.ball.vy + state.nudge.y }
      : state.ball;
  const stepped = stepTable(kicked, moved, tick, rng);
  const settle = (seat: Seat): Swimmer => ({
    ...moved[seat],
    ...keepInside(seat, stepped.swimmers[seat]),
  });
  const goal = goalFor(stepped.ball.y);
  const events: BallEvent[] = goal === null ? [...stepped.events] : [...stepped.events, "goal"];
  let result: BallState["result"] = goal;
  if (result === null && tick >= ROUND_TICKS) result = clockResult(stepped.ball.y);
  return {
    ...state,
    tick,
    ball: stepped.ball,
    swimmers: { p1: settle("p1"), p2: settle("p2") },
    result,
    events,
  };
};

export const outcomeOf = (state: BallState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

const swimmerView = (seat: Seat, swimmer: Swimmer): SwimmerView => ({
  ...toSeat(seat, swimmer),
  dash: swimmer.dashLeft,
  cooldown: swimmer.cooldown,
});

export const viewOf = (state: BallState, seat: Seat): BallView => ({
  you: seat,
  tick: state.tick,
  clockLeft: Math.max(0, ROUND_TICKS - state.tick),
  me: swimmerView(seat, state.swimmers[seat]),
  rival: swimmerView(seat, state.swimmers[otherSeat(seat)]),
  ball: toSeat(seat, state.ball),
  stick: stickFromWorld(seat, state.swimmers[seat].stick),
  events: state.events,
  result: state.result,
});

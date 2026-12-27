import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  HALF,
  HEIGHT,
  MOUTH_LEFT,
  MOUTH_RIGHT,
  PADDLE_HOME_Y,
  PADDLE_RADIUS,
  PUCK_RADIUS,
  RESERVE_OFFSET,
  RESERVE_SPEED,
  SERVE_OFFSET,
  STALL_TICKS,
  WIDTH,
} from "./constants";
import { fromWorld, moverFromWorld, toWorld } from "./frame";
import { stepTable } from "./table";
import type {
  HockeyAction,
  HockeyEvent,
  HockeyState,
  HockeyView,
  Mover,
  PaddleState,
  Point,
} from "./types";

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** Where a paddle may be, in the world frame: inside the walls and inside its own half. */
export const clampPaddle = (seat: Seat, point: Point): Point => {
  const x = clamp(point.x, PADDLE_RADIUS, WIDTH - PADDLE_RADIUS);
  return seat === "p1"
    ? { x, y: clamp(point.y, HALF + PADDLE_RADIUS, HEIGHT - PADDLE_RADIUS) }
    : { x, y: clamp(point.y, PADDLE_RADIUS, HALF - PADDLE_RADIUS) };
};

const homePaddle = (seat: Seat): PaddleState => {
  const home = toWorld(seat, { x: WIDTH / 2, y: PADDLE_HOME_Y });
  return { ...home, tx: home.x, ty: home.y, held: false };
};

/** The puck resting on the centre line, on the side of the seat that serves. */
const servePuck = (seat: Seat, offset: number, speed: number): Mover => {
  const towardSeat = seat === "p1" ? 1 : -1;
  return {
    x: WIDTH / 2,
    y: HALF + towardSeat * offset,
    vx: 0,
    vy: towardSeat * speed,
  };
};

export const createState = ({ firstSeat }: InitContext): HockeyState => ({
  tick: 0,
  puck: servePuck(firstSeat, SERVE_OFFSET, 0),
  paddles: { p1: homePaddle("p1"), p2: homePaddle("p2") },
  idle: { p1: 0, p2: 0 },
  serve: firstSeat,
  lastTouch: null,
  scorer: null,
  events: [],
});

export const isLegal = (state: HockeyState, seat: Seat, action: HockeyAction): boolean => {
  if (state.scorer !== null || (seat !== "p1" && seat !== "p2")) return false;
  if (action?.type === "release") return true;
  return action?.type === "move" && Number.isFinite(action.x) && Number.isFinite(action.y);
};

/** A move sets the finger target (in the seat's own frame); a release stops the paddle where it is. */
export const applyInput = (state: HockeyState, seat: Seat, action: HockeyAction): HockeyState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`73-air-hockey: ${seat} sent an input the rules refuse`);
  }
  const paddle = state.paddles[seat];
  if (action.type === "release") {
    return { ...state, paddles: { ...state.paddles, [seat]: { ...paddle, held: false } } };
  }
  const target = clampPaddle(seat, toWorld(seat, action));
  const next: PaddleState = { ...paddle, tx: target.x, ty: target.y, held: true };
  return { ...state, paddles: { ...state.paddles, [seat]: next } };
};

const halfOf = (puck: Point): Seat => (puck.y >= HALF ? "p1" : "p2");

/** Which seat's goal the puck has fully crossed, or null. */
const goalAgainst = (puck: Point): Seat | null => {
  if (puck.x <= MOUTH_LEFT || puck.x >= MOUTH_RIGHT) return null;
  if (puck.y < -PUCK_RADIUS) return "p2";
  return puck.y > HEIGHT + PUCK_RADIUS ? "p1" : null;
};

/** The stall breaker: a puck lying 7 s in a half the seat never touched is put back in play. */
const stallCount = (state: HockeyState, puck: Mover, touched: readonly Seat[]) => {
  const half = halfOf(puck);
  const idle = { p1: 0, p2: 0 };
  idle[half] = touched.includes(half) ? 0 : state.idle[half] + 1;
  return idle;
};

export const stepState = (state: HockeyState, { rng }: StepContext): HockeyState => {
  const tick = state.tick + 1;
  if (state.scorer !== null) return { ...state, tick, events: [] };
  const stepped = stepTable(state, rng);
  const events: HockeyEvent[] = [...stepped.events];
  const conceded = goalAgainst(stepped.puck);
  const lastTouch = stepped.touched.at(-1) ?? state.lastTouch;
  const base = { ...state, tick, paddles: stepped.paddles, lastTouch };
  if (conceded !== null) {
    return {
      ...base,
      puck: stepped.puck,
      scorer: otherSeat(conceded),
      events: [...events, "goal"],
    };
  }
  const idle = stallCount(state, stepped.puck, stepped.touched);
  const half = halfOf(stepped.puck);
  if (idle[half] >= STALL_TICKS) {
    const puck = servePuck(half, RESERVE_OFFSET, RESERVE_SPEED);
    return { ...base, puck, idle: { p1: 0, p2: 0 }, events: [...events, "reserve"] };
  }
  return { ...base, puck: stepped.puck, idle, events };
};

export const outcome = (state: HockeyState): RoundOutcome | null =>
  state.scorer === null ? null : { winner: state.scorer };

export const view = (state: HockeyState, seat: Seat): HockeyView => {
  const own = fromWorld(seat, state.paddles[seat]);
  const rival = fromWorld(seat, state.paddles[otherSeat(seat)]);
  return {
    you: seat,
    tick: state.tick,
    puck: moverFromWorld(seat, state.puck),
    own: { x: own.x, y: own.y, held: state.paddles[seat].held },
    rival: { x: rival.x, y: rival.y },
    serve: state.serve,
    lastTouch: state.lastTouch,
    scorer: state.scorer,
    events: state.events,
  };
};

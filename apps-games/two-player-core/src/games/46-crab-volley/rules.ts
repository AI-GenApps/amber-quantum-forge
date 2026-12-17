import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  COURT_L,
  COURT_W,
  CRAB_R,
  CRAB_SPEED,
  DT,
  GUARD_TICKS,
  HIT_COOLDOWN_TICKS,
  HIT_Z,
  NET_Y,
  NET_Z,
  PAUSE_TICKS,
  REACH,
  START_X,
  START_Y,
  TARGET_POINTS,
  TOSS_Z,
} from "./constants";
import { crossesNet, halfOwner, isOutside, launch, pastNet, stepBall } from "./flight";
import { fromFrame, toFrame } from "./frame";
import type {
  Ball,
  Crab,
  PointInfo,
  PointReason,
  VolleyAction,
  VolleyState,
  VolleyView,
} from "./types";

const standingCrab = (seat: Seat): Crab => {
  const spot = fromFrame(seat, START_X, START_Y);
  return { x: spot.x, y: spot.y, tx: spot.x, ty: spot.y, speed: 0, cooldown: 0 };
};

const restingBall = (x: number, y: number): Ball => ({
  x,
  y,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  lastHitter: null,
  crossed: false,
  touches: 0,
});

/** The server's crab stands ready; both crabs start at the middle of their halves. */
export const initVolley = (context: InitContext): VolleyState => {
  const crabs = { p1: standingCrab("p1"), p2: standingCrab("p2") };
  const server = context.firstSeat;
  return {
    tick: 0,
    phase: "pause",
    pauseLeft: PAUSE_TICKS,
    server,
    points: { p1: 0, p2: 0 },
    crabs,
    ball: restingBall(crabs[server].x, crabs[server].y),
    last: null,
    winner: null,
  };
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A move needs two finite numbers (the core clamps them); a release needs nothing. */
export const isLegalAction = (state: VolleyState, seat: Seat, action: VolleyAction): boolean => {
  if (state.winner !== null) return false;
  if (seat !== "p1" && seat !== "p2") return false;
  if (typeof action !== "object" || action === null) return false;
  if (action.type === "release") return true;
  return action.type === "move" && isFiniteNumber(action.x) && isFiniteNumber(action.y);
};

const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** A target in the seat's own frame, kept inside its own half. */
export const clampTarget = (x: number, y: number): { x: number; y: number } => ({
  x: clamp(x, CRAB_R, COURT_W - CRAB_R),
  y: clamp(y, NET_Y + CRAB_R, COURT_L - CRAB_R),
});

export const applyAction = (state: VolleyState, seat: Seat, action: VolleyAction): VolleyState => {
  const crab = state.crabs[seat];
  const target =
    action.type === "release"
      ? { x: crab.x, y: crab.y }
      : (() => {
          const own = clampTarget(action.x, action.y);
          return fromFrame(seat, own.x, own.y);
        })();
  return {
    ...state,
    crabs: { ...state.crabs, [seat]: { ...crab, tx: target.x, ty: target.y } },
  };
};

const moveCrab = (crab: Crab): Crab => {
  const dx = crab.tx - crab.x;
  const dy = crab.ty - crab.y;
  const dist = Math.hypot(dx, dy);
  const reach = CRAB_SPEED * DT;
  const cooldown = Math.max(0, crab.cooldown - 1);
  if (dist <= reach) {
    return { ...crab, x: crab.tx, y: crab.ty, speed: dist / reach, cooldown };
  }
  return {
    ...crab,
    x: crab.x + (dx / dist) * reach,
    y: crab.y + (dy / dist) * reach,
    speed: 1,
    cooldown,
  };
};

/** A crab hits when the ball is low, in its claw's reach, the crab is rested and the ball is not its own. */
export const canHit = (ball: Ball, crab: Crab, seat: Seat): boolean =>
  ball.z < HIT_Z &&
  crab.cooldown === 0 &&
  Math.hypot(ball.x - crab.x, ball.y - crab.y) <= REACH &&
  !(ball.lastHitter === seat && !ball.crossed);

const tryHits = (state: VolleyState): VolleyState => {
  for (const seat of ["p1", "p2"] as const) {
    const crab = state.crabs[seat];
    if (!canHit(state.ball, crab, seat)) continue;
    const dir = seat === "p1" ? -1 : 1;
    const hit = launch(state.ball, crab.x, crab.speed, dir);
    const ball: Ball = {
      ...hit,
      lastHitter: seat,
      crossed: pastNet(seat, hit.y),
      touches: state.ball.touches + 1,
    };
    return {
      ...state,
      ball,
      crabs: { ...state.crabs, [seat]: { ...crab, cooldown: HIT_COOLDOWN_TICKS } },
    };
  }
  return state;
};

const leaderOf = (points: PerSeat<number>): Seat | "draw" =>
  points.p1 === points.p2 ? "draw" : points.p1 > points.p2 ? "p1" : "p2";

/** Awards the point and starts the pause; ends the match at the target. */
const scorePoint = (
  state: VolleyState,
  winner: Seat,
  reason: PointReason,
  x: number,
  y: number,
): VolleyState => {
  const points = { ...state.points, [winner]: state.points[winner] + 1 };
  const info: PointInfo = { winner, reason, x, y };
  return {
    ...state,
    points,
    phase: "pause",
    pauseLeft: PAUSE_TICKS,
    server: otherSeat(state.server),
    ball: { ...restingBall(x, y), lastHitter: state.ball.lastHitter, touches: state.ball.touches },
    last: info,
    winner: points[winner] >= TARGET_POINTS ? winner : null,
  };
};

/** Who gets the point when the ball first touches the sand at (x, y). */
const landingResult = (state: VolleyState, x: number, y: number): [Seat, PointReason] => {
  const hitter = state.ball.lastHitter;
  if (hitter === null) return [otherSeat(state.server), "serve"];
  if (isOutside(x, y)) return [otherSeat(hitter), "out"];
  return halfOwner(y) === hitter ? [otherSeat(hitter), "own-half"] : [hitter, "landed"];
};

const flyBall = (state: VolleyState): VolleyState => {
  const before = state.ball;
  const hitter = before.lastHitter;
  const moved = stepBall(before);
  if (hitter !== null && crossesNet(before, moved) && moved.z < NET_Z) {
    return scorePoint(state, otherSeat(hitter), "net", moved.x, moved.y);
  }
  if (moved.z <= 0) {
    const [winner, reason] = landingResult(state, moved.x, moved.y);
    return scorePoint(state, winner, reason, moved.x, moved.y);
  }
  const crossed = hitter !== null && (before.crossed || pastNet(hitter, moved.y));
  return { ...state, ball: { ...moved, crossed } };
};

const toss = (state: VolleyState): VolleyState => {
  const crab = state.crabs[state.server];
  return {
    ...state,
    phase: "rally",
    pauseLeft: 0,
    ball: { ...restingBall(crab.x, crab.y), z: TOSS_Z },
  };
};

const finishByGuard = (state: VolleyState): VolleyState => ({
  ...state,
  winner: leaderOf(state.points),
});

/** One fixed step: crabs run, the pause counts down or the ball flies and hits are tried. */
export const stepVolley = (state: VolleyState): VolleyState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const crabs = { p1: moveCrab(state.crabs.p1), p2: moveCrab(state.crabs.p2) };
  let next: VolleyState = { ...state, tick, crabs };
  if (tick >= GUARD_TICKS) return finishByGuard(next);
  if (next.phase === "pause") {
    const pauseLeft = next.pauseLeft - 1;
    next = { ...next, pauseLeft };
    return pauseLeft <= 0 ? toss(next) : next;
  }
  return flyBall(tryHits(next));
};

export const outcomeOf = (state: VolleyState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: VolleyState, seat: Seat): VolleyView => {
  const own = (x: number, y: number) => toFrame(seat, x, y);
  const flip = seat === "p2" ? -1 : 1;
  const crabView = (crab: Crab) => ({ ...own(crab.x, crab.y), speed: crab.speed });
  const ballSpot = own(state.ball.x, state.ball.y);
  const last = state.last;
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    pauseLeft: state.pauseLeft,
    server: state.server,
    points: state.points,
    crabs: { p1: crabView(state.crabs.p1), p2: crabView(state.crabs.p2) },
    ball: {
      ...state.ball,
      x: ballSpot.x,
      y: ballSpot.y,
      vx: state.ball.vx * flip,
      vy: state.ball.vy * flip,
    },
    last: last === null ? null : { ...last, ...own(last.x, last.y) },
    over: state.winner !== null,
  };
};

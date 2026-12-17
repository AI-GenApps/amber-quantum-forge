import { clamp } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { CUE_ID, MAX_SPEED, PULL_MAX, PULL_MIN } from "./constants";
import { turnPoint, turnVector } from "./frame";
import { freshShot, initialBalls } from "./setup";
import { ballsLeft } from "./shot";
import { isFreeSpot } from "./table";
import type { Ball, PoolAction, PoolState } from "./types";

export const initialState = ({ rng, firstSeat }: InitContext): PoolState => {
  const balls = initialBalls(rng, firstSeat);
  return {
    tick: 0,
    stage: "aim",
    stageTick: 0,
    turn: firstSeat,
    balls,
    inHand: false,
    held: null,
    shot: freshShot(7),
    shots: { p1: 0, p2: 0 },
    last: null,
    winner: null,
    draw: false,
    ending: null,
  };
};

export const cueOf = (balls: readonly Ball[]): Ball => {
  const cue = balls.find((ball) => ball.id === CUE_ID);
  if (!cue) throw new Error("pool 8: the cue ball is missing");
  return cue;
};

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** A pull in the world frame: its power (0 to 1) and whether it is long enough to shoot. */
export const pullPower = (held: { x: number; y: number }): { power: number; armed: boolean } => {
  const length = Math.hypot(held.x, held.y);
  return { power: clamp(length / PULL_MAX, 0, 1), armed: length >= PULL_MIN };
};

/** The launch velocity for a pull: opposite to the pull, speed from its length. */
export const launchVelocity = (held: { x: number; y: number }): { vx: number; vy: number } => {
  const length = Math.hypot(held.x, held.y);
  const speed = MAX_SPEED * clamp(length / PULL_MAX, 0, 1);
  return { vx: (-held.x / length) * speed, vy: (-held.y / length) * speed };
};

export const isLegal = (state: PoolState, seat: Seat, action: PoolAction): boolean => {
  if (seat !== state.turn) return false;
  const type = (action as { type?: unknown } | null)?.type;
  if (state.stage === "place") {
    if (type === "release") return true;
    if (type !== "place") return false;
    const { x, y } = action as { x: unknown; y: unknown };
    if (!finite(x) || !finite(y)) return false;
    const spot = turnPoint(seat, { x, y });
    return isFreeSpot(state.balls, spot.x, spot.y);
  }
  if (state.stage === "aim") {
    if (type === "release" || type === "cancel") return true;
    if (type !== "aim") return false;
    const { dx, dy } = action as { dx: unknown; dy: unknown };
    return finite(dx) && finite(dy);
  }
  return false;
};

/** Strikes the cue ball with the held pull. The caller has checked the pull is long enough. */
export const launch = (state: PoolState, held: { x: number; y: number }): PoolState => {
  const { vx, vy } = launchVelocity(held);
  const seat = state.turn;
  return {
    ...state,
    stage: "roll",
    stageTick: state.tick,
    held: null,
    inHand: false,
    shots: { ...state.shots, [seat]: state.shots[seat] + 1 },
    shot: freshShot(ballsLeft(state.balls, seat)),
    balls: state.balls.map((ball) => (ball.id === CUE_ID ? { ...ball, vx, vy } : ball)),
  };
};

export const apply = (state: PoolState, seat: Seat, action: PoolAction): PoolState => {
  if (!isLegal(state, seat, action)) throw new Error("pool 8: that input is not legal now");
  if (action.type === "place") {
    const spot = turnPoint(seat, action);
    return {
      ...state,
      balls: state.balls.map((ball) => (ball.id === CUE_ID ? { ...ball, ...spot } : ball)),
    };
  }
  if (action.type === "aim") {
    return { ...state, held: turnVector(seat, { x: action.dx, y: action.dy }) };
  }
  if (action.type === "cancel") return { ...state, held: null };
  if (state.stage === "place")
    return { ...state, stage: "aim", stageTick: state.tick, inHand: false };
  const held = state.held;
  if (held === null || !pullPower(held).armed) return { ...state, held: null };
  return launch(state, held);
};

export const outcome = (state: PoolState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};

import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { LANES, PADDLE_MAX_X, PADDLE_MIN_X, START_SPEED, TARGET_POINTS, WIDTH } from "./constants";
import { ballFromWorld, brickFromWorld, fromWorld, toWorld } from "./frame";
import { freshBricks, serveBall, stepState } from "./sim";
import type { PaddleState, RallyAction, RallyState, RallyView } from "./types";

export { stepState };

export const clampPaddle = (x: number): number => Math.min(PADDLE_MAX_X, Math.max(PADDLE_MIN_X, x));

const homePaddle = (): PaddleState => ({ x: WIDTH / 2, tx: WIDTH / 2, held: false });

/** Two balls from the centre lanes: one toward each seat, the lanes swapped by who serves first. */
export const createState = ({ firstSeat, rng }: InitContext): RallyState => {
  const [near, far] = firstSeat === "p1" ? LANES : [LANES[1], LANES[0]];
  return {
    tick: 0,
    balls: [serveBall(near, "p1", START_SPEED, rng), serveBall(far, "p2", START_SPEED, rng)],
    paddles: { p1: homePaddle(), p2: homePaddle() },
    bricks: freshBricks(),
    rebuildIn: 0,
    points: { p1: 0, p2: 0 },
    winner: null,
    events: [],
  };
};

export const isLegal = (state: RallyState, seat: Seat, action: RallyAction): boolean => {
  if (state.winner !== null || (seat !== "p1" && seat !== "p2")) return false;
  if (action?.type === "release") return true;
  return action?.type === "move" && Number.isFinite(action.x);
};

/** A move sets the finger's x (own frame, turned into the world here); a release stops the paddle. */
export const applyInput = (state: RallyState, seat: Seat, action: RallyAction): RallyState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`101-brick-rally: ${seat} sent an input the rules refuse`);
  }
  const paddle = state.paddles[seat];
  const next: PaddleState =
    action.type === "release"
      ? { ...paddle, held: false }
      : { ...paddle, tx: clampPaddle(toWorld(seat, { x: action.x, y: 0 }).x), held: true };
  return { ...state, paddles: { ...state.paddles, [seat]: next } };
};

export const outcome = (state: RallyState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: RallyState, seat: Seat): RallyView => ({
  you: seat,
  tick: state.tick,
  own: { x: fromWorld(seat, { x: state.paddles[seat].x, y: 0 }).x, held: state.paddles[seat].held },
  rival: { x: fromWorld(seat, { x: state.paddles[otherSeat(seat)].x, y: 0 }).x },
  balls: state.balls.map((ball) => ballFromWorld(seat, ball)),
  bricks: state.bricks.map((brick) => brickFromWorld(seat, brick)),
  points: { own: state.points[seat], rival: state.points[otherSeat(seat)] },
  target: TARGET_POINTS,
  ended: state.winner !== null,
  events: state.events,
});

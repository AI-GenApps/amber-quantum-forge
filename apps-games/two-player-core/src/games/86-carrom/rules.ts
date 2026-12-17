import { clamp, dragToAim } from "../../kits/aim/aim";
import type { Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { BASE_LEFT, BASE_LENGTH, CENTRE, LAUNCH_SPEED, PULL_MAX, PULL_MIN } from "./constants";
import { turnVector } from "./frame";
import { baselineX, baselineY, nudgeStriker, openingPieces } from "./layout";
import { downCount, finishStrike } from "./strike";
import type { CarromAction, CarromState } from "./types";

/** A turn set up for `seat`: the striker on its baseline (middle, or the nearest clear spot), nothing held. */
export const beginTurn = (state: CarromState, seat: Seat): CarromState => {
  const y = baselineY(seat);
  return {
    ...state,
    turn: seat,
    stage: "slide",
    stageTick: state.tick,
    striker: { x: nudgeStriker(state.pieces, y, CENTRE), y, vx: 0, vy: 0 },
    held: null,
    potted: [],
    strikerDown: false,
  };
};

export const initialState = ({ rng, firstSeat }: InitContext): CarromState =>
  beginTurn(
    {
      tick: 0,
      turn: firstSeat,
      stage: "slide",
      stageTick: 0,
      pieces: openingPieces(rng.int(2) === 0 ? 0 : 1),
      striker: null,
      held: null,
      queen: { status: "board", by: null },
      strikes: { p1: 0, p2: 0 },
      potted: [],
      strikerDown: false,
      last: null,
      winner: null,
      draw: false,
    },
    firstSeat,
  );

/** A baseline fraction 0 to 1 in the world frame for a striker x. */
export const fractionOf = (x: number): number => (x - BASE_LEFT) / BASE_LENGTH;

export interface Launch {
  /** 0 to 1 */
  readonly power: number;
  readonly vx: number;
  readonly vy: number;
}

/** The launch for a pull vector: opposite to the pull, power from its length. Null under 8 units. */
export const launchFromPull = (dx: number, dy: number): Launch | null => {
  const aim = dragToAim(
    { x: 0, y: 0 },
    { x: dx, y: dy },
    { maxPull: PULL_MAX, minPull: PULL_MIN, limits: { minAngle: -Math.PI, maxAngle: Math.PI } },
  );
  if (!aim.armed) return null;
  const length = Math.hypot(dx, dy);
  const speed = LAUNCH_SPEED * clamp(length / PULL_MAX, 0, 1);
  return { power: aim.power, vx: (-dx / length) * speed, vy: (-dy / length) * speed };
};

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isLegal = (state: CarromState, seat: Seat, action: CarromAction): boolean => {
  if (seat !== state.turn || (state.stage !== "slide" && state.stage !== "aim")) return false;
  switch (action?.type) {
    case "slide":
      return state.stage === "slide" && finite(action.x);
    case "aim":
      return finite(action.dx) && finite(action.dy);
    case "release":
    case "cancel":
      return state.stage === "aim";
    default:
      return false;
  }
};

/** Launches the held pull, or drops it when it is too short. */
export const launch = (state: CarromState): CarromState => {
  const pull = state.held === null ? null : launchFromPull(state.held.x, state.held.y);
  if (pull === null || state.striker === null) return { ...state, held: null };
  return {
    ...state,
    stage: "roll",
    stageTick: state.tick,
    held: null,
    potted: [],
    strikerDown: false,
    striker: { ...state.striker, vx: pull.vx, vy: pull.vy },
  };
};

/** The aim time ran out: a pull in place is launched, otherwise the turn passes with a foul. */
export const timeUp = (state: CarromState): CarromState => {
  const launched = launch(state);
  return launched.stage === "roll" ? launched : finishStrike({ ...state, held: null }, true);
};

export const apply = (state: CarromState, seat: Seat, action: CarromAction): CarromState => {
  if (!isLegal(state, seat, action)) throw new Error("carrom: that input is not legal now");
  if (action.type === "cancel") return { ...state, held: null };
  if (action.type === "release") return launch(state);
  if (action.type === "aim") {
    const pull = turnVector(seat, { x: action.dx, y: action.dy });
    return state.stage === "slide"
      ? { ...state, stage: "aim", stageTick: state.tick, held: pull }
      : { ...state, held: pull };
  }
  const fraction = seat === "p1" ? clamp(action.x, 0, 1) : 1 - clamp(action.x, 0, 1);
  const striker = state.striker;
  if (striker === null) return state;
  const x = nudgeStriker(state.pieces, striker.y, baselineX(fraction));
  return { ...state, striker: { ...striker, x } };
};

export const outcome = (state: CarromState): RoundOutcome | null => {
  if (state.winner !== null) return { winner: state.winner };
  return state.draw ? { winner: "draw" } : null;
};

export const scoreOf = (state: CarromState): { p1: number; p2: number } => ({
  p1: downCount(state.pieces, "p1"),
  p2: downCount(state.pieces, "p2"),
});

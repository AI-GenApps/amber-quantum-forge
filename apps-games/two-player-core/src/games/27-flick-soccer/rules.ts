import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  AIM_TICKS,
  BEAT_TICKS,
  DISCS_PER_SEAT,
  EXTRA_FLICKS,
  FLICK_SPEED,
  MAX_PULL,
  MIN_PULL,
  REGULATION_FLICKS,
  SLIDE_TICKS,
  TARGET_GOALS,
} from "./constants";
import { layoutFor, turnVector } from "./frame";
import {
  buildPitch,
  type GoalSide,
  isMoving,
  kickoffLayout,
  readLayout,
  settle,
  stepPitch,
  withLaunch,
} from "./pitch";
import type { FlickAction, FlickState, FlickView, Layout, Pull } from "./types";

export const initFlick = (context: InitContext): FlickState => ({
  tick: 0,
  phase: "aim",
  phaseTicks: 0,
  turn: context.firstSeat,
  layout: kickoffLayout(),
  goals: { p1: 0, p2: 0 },
  flicks: { p1: 0, p2: 0 },
  pull: null,
  extra: false,
  scored: null,
  lastFlick: null,
  winner: null,
});

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Only the seat to move may act, during its aim phase. */
export const isLegalAction = (state: FlickState, seat: Seat, action: FlickAction): boolean => {
  if (state.winner !== null || state.phase !== "aim" || seat !== state.turn) return false;
  if (typeof action !== "object" || action === null) return false;
  if (action.type === "release" || action.type === "cancel") return true;
  return (
    action.type === "aim" &&
    Number.isInteger(action.disc) &&
    action.disc >= 0 &&
    action.disc < DISCS_PER_SEAT &&
    isFiniteNumber(action.dx) &&
    isFiniteNumber(action.dy)
  );
};

/** A pull of `length` units as a fraction of full power. */
export const powerOf = (dx: number, dy: number): number =>
  Math.min(1, Math.hypot(dx, dy) / MAX_PULL);

const clampPull = (disc: number, dx: number, dy: number): Pull => {
  const length = Math.hypot(dx, dy);
  const scale = length > MAX_PULL ? MAX_PULL / length : 1;
  return { disc, dx: dx * scale, dy: dy * scale };
};

const sideOf = (seat: Seat): "low" | "high" => (seat === "p1" ? "low" : "high");

/** Launches the held pull: the disc flies opposite to the pull at 240 x power units per second. */
const launch = (state: FlickState, pull: Pull): FlickState => {
  const seat = state.turn;
  const power = powerOf(pull.dx, pull.dy);
  const length = Math.hypot(pull.dx, pull.dy);
  const dir = turnVector(seat, (0 - pull.dx) / length, (0 - pull.dy) / length);
  const layout = withLaunch(
    state.layout,
    sideOf(seat),
    pull.disc,
    dir.x * FLICK_SPEED * power,
    dir.y * FLICK_SPEED * power,
  );
  const extra = state.flicks.p1 >= REGULATION_FLICKS && state.flicks.p2 >= REGULATION_FLICKS;
  return {
    ...state,
    phase: "slide",
    phaseTicks: 0,
    layout,
    pull: null,
    extra,
    flicks: { ...state.flicks, [seat]: state.flicks[seat] + 1 },
    lastFlick: { seat, disc: pull.disc, power },
  };
};

export const applyAction = (state: FlickState, seat: Seat, action: FlickAction): FlickState => {
  if (!isLegalAction(state, seat, action)) {
    throw new Error(
      `flick soccer: ${seat} cannot send ${String((action as FlickAction)?.type)} now`,
    );
  }
  if (action.type === "aim")
    return { ...state, pull: clampPull(action.disc, action.dx, action.dy) };
  const pull = state.pull;
  if (action.type === "release" && pull !== null && Math.hypot(pull.dx, pull.dy) >= MIN_PULL) {
    return launch(state, pull);
  }
  return { ...state, pull: null };
};

const leaderOf = (goals: PerSeat<number>): Seat | "draw" =>
  goals.p1 === goals.p2 ? "draw" : goals.p1 > goals.p2 ? "p1" : "p2";

const finish = (state: FlickState, winner: Seat | "draw"): FlickState => ({
  ...state,
  phase: "over",
  phaseTicks: 0,
  winner,
});

/** A goal: the winner is known at once at 3 goals or in sudden death; otherwise a beat, then kick-off. */
const goalScored = (state: FlickState, side: GoalSide, layout: Layout): FlickState => {
  const scorer: Seat = side === "low" ? "p2" : "p1";
  const goals = { ...state.goals, [scorer]: state.goals[scorer] + 1 };
  const next: FlickState = {
    ...state,
    layout: settle(layout),
    goals,
    scored: scorer,
    phase: "beat",
    phaseTicks: 0,
  };
  return goals[scorer] >= TARGET_GOALS || state.extra ? finish(next, scorer) : next;
};

/** After 12 flicks each the leader wins; level goals play up to 4 more flicks each. */
const capCheck = (state: FlickState): FlickState => {
  if (state.flicks.p1 !== state.flicks.p2) return state;
  if (state.flicks.p1 === REGULATION_FLICKS && state.goals.p1 !== state.goals.p2) {
    return finish(state, leaderOf(state.goals));
  }
  if (state.flicks.p1 === REGULATION_FLICKS + EXTRA_FLICKS) return finish(state, "draw");
  return state;
};

const nextTurn = (state: FlickState): FlickState => {
  const layout = state.scored === null ? state.layout : kickoffLayout();
  return capCheck({
    ...state,
    layout,
    scored: null,
    phase: "aim",
    phaseTicks: 0,
    turn: otherSeat(state.turn),
    pull: null,
  });
};

/** The slide: one physics step, then rest, goal or the 7 s limit decides what comes next. */
const slideStep = (state: FlickState, rng: Rng): FlickState => {
  const pitch = buildPitch(state.layout, rng);
  const goal = stepPitch(pitch);
  const layout = readLayout(pitch);
  if (goal !== null) return goalScored(state, goal, layout);
  if (isMoving(layout) && state.phaseTicks < SLIDE_TICKS) return { ...state, layout };
  return { ...state, layout: settle(layout), phase: "beat", phaseTicks: 0 };
};

/** The aim timer ran out: a held pull is launched, otherwise the turn is skipped (and counted). */
const aimTimeout = (state: FlickState): FlickState => {
  const pull = state.pull;
  if (pull !== null && Math.hypot(pull.dx, pull.dy) >= MIN_PULL) return launch(state, pull);
  return {
    ...state,
    phase: "beat",
    phaseTicks: 0,
    pull: null,
    flicks: { ...state.flicks, [state.turn]: state.flicks[state.turn] + 1 },
  };
};

export const stepFlick = (state: FlickState, rng: Rng): FlickState => {
  if (state.phase === "over") return state;
  const timed: FlickState = { ...state, tick: state.tick + 1, phaseTicks: state.phaseTicks + 1 };
  if (timed.phase === "aim") return timed.phaseTicks >= AIM_TICKS ? aimTimeout(timed) : timed;
  if (timed.phase === "slide") return slideStep(timed, rng);
  return timed.phaseTicks >= BEAT_TICKS ? nextTurn(timed) : timed;
};

export const outcomeOf = (state: FlickState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: FlickState, seat: Seat): FlickView => {
  const seen = layoutFor(seat, state.layout);
  const myTurn = state.turn === seat && state.phase === "aim";
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    phaseTicks: state.phaseTicks,
    turn: state.turn,
    myTurn,
    aimLeft: state.phase === "aim" ? AIM_TICKS - state.phaseTicks : 0,
    me: seen.low,
    rival: seen.high,
    ball: seen.ball,
    goals: state.goals,
    flicks: state.flicks,
    extra: state.extra,
    scored: state.scored,
    pull: myTurn ? state.pull : null,
    lastFlick: state.lastFlick,
    over: state.winner !== null,
    winner: state.winner,
  };
};

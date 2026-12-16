import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { AIM_TICKS, BALLS_PER_TURN, FLIGHT_TICKS } from "./constants";
import { rerack } from "./layout";
import { isSwipe, judgeLanding, landingPoint } from "./toss";
import { afterBall, cupsLeft, freshCups } from "./turns";
import type { CupAction, CupState, CupView, Toss } from "./types";

export const initCup = (firstSeat: Seat): CupState => ({
  tick: 0,
  firstSeat,
  cups: freshCups(),
  turn: firstSeat,
  ballsLeft: BALLS_PER_TURN,
  phase: "aim",
  phaseTick: 0,
  pairs: 0,
  sudden: 0,
  thrown: { p1: 0, p2: 0 },
  last: null,
  winner: null,
});

/** The seat that may swipe now. */
export const thrower = (state: CupState): Seat | null =>
  state.phase === "aim" ? state.turn : null;

export const isLegalSwipe = (state: CupState, seat: Seat, action: CupAction): boolean =>
  state.winner === null &&
  state.phase === "aim" &&
  SEATS.includes(seat) &&
  seat === state.turn &&
  isSwipe(action);

/** The cups after a ball took `cupId`: one is removed and a re-rack may follow. */
const withoutCup = (state: CupState, seat: Seat, cupId: number): CupState["cups"] => {
  const standing = state.cups[seat].filter((cup) => cup.id !== cupId);
  return { ...state.cups, [seat]: rerack(standing) };
};

const toFlight = (state: CupState, last: Toss, cups = state.cups): CupState => ({
  ...state,
  cups,
  last,
  phase: "flight",
  phaseTick: 0,
  thrown: { ...state.thrown, [last.seat]: state.thrown[last.seat] + 1 },
});

export const applySwipe = (state: CupState, seat: Seat, action: CupAction, rng: Rng): CupState => {
  const point = landingPoint(action);
  const landing = judgeLanding(state.cups[seat], point, rng);
  const toss: Toss = {
    seat,
    kind: landing.kind,
    x: point.x,
    y: point.y,
    cup: landing.cup?.id ?? null,
  };
  return toFlight(state, toss, landing.cup ? withoutCup(state, seat, landing.cup.id) : state.cups);
};

/** One fixed step: the aim timer, or the beat after a ball. */
export const stepCup = (state: CupState): CupState => {
  if (state.phase === "over") return state;
  const next = { ...state, tick: state.tick + 1, phaseTick: state.phaseTick + 1 };
  if (next.phase === "aim") {
    if (next.phaseTick < AIM_TICKS) return next;
    const lost: Toss = { seat: next.turn, kind: "lost", x: 0, y: 0, cup: null };
    return toFlight(next, lost);
  }
  return next.phaseTick >= FLIGHT_TICKS ? afterBall(next) : next;
};

export const outcomeCup = (state: CupState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreCup = (state: CupState): PerSeat<number> => cupsLeft(state);

export const viewCup = (state: CupState, seat: Seat): CupView => ({
  you: seat,
  tick: state.tick,
  phase: state.phase,
  thrower: state.turn,
  yourTurn: state.phase === "aim" && state.turn === seat,
  ballsLeft: state.ballsLeft,
  aimAge: state.phase === "aim" ? state.phaseTick : 0,
  cups: state.cups,
  cupsLeft: cupsLeft(state),
  last: state.last,
  pair: state.pairs + 1,
  sudden: state.sudden,
  winner: state.winner,
});

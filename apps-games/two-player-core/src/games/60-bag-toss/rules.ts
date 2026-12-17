import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { atRest, isSwipe, stepBags, throwBag } from "./board";
import { AIM_TICKS, SLIDE_TICKS, TALLY_TICKS } from "./constants";
import { bagsLeft, matchWinner, starterOf, tallyRound } from "./rounds";
import type { BagAction, BagState, BagView, Toss } from "./types";

const noBags = { p1: 0, p2: 0 } as const;

const startRound = (state: BagState, round: number): BagState => ({
  ...state,
  round,
  bags: [],
  thrown: noBags,
  turn: starterOf(state, round),
  phase: "aim",
  phaseTick: 0,
});

export const initBag = (firstSeat: BagState["firstSeat"]): BagState =>
  startRound(
    {
      tick: 0,
      firstSeat,
      round: 1,
      bags: [],
      nextId: 1,
      thrown: noBags,
      turn: firstSeat,
      phase: "aim",
      phaseTick: 0,
      totals: { p1: 0, p2: 0 },
      last: null,
      lastRound: null,
      winner: null,
    },
    1,
  );

/** The seat that may swipe now. */
export const thrower = (state: BagState): Seat | null =>
  state.phase === "aim" ? state.turn : null;

export const isLegalSwipe = (state: BagState, seat: Seat, action: BagAction): boolean =>
  state.winner === null &&
  state.phase === "aim" &&
  SEATS.includes(seat) &&
  seat === state.turn &&
  isSwipe(action);

const slide = (state: BagState, seat: Seat, toss: Toss, bags = state.bags): BagState => ({
  ...state,
  bags,
  last: toss,
  phase: "slide",
  phaseTick: 0,
  thrown: { ...state.thrown, [seat]: state.thrown[seat] + 1 },
});

export const applySwipe = (state: BagState, seat: Seat, action: BagAction): BagState => {
  const thrown = throwBag(seat, action, state.nextId);
  const toss: Toss = { seat, result: thrown.result, x: thrown.point.x, y: thrown.point.y };
  if (thrown.bag === null) return slide(state, seat, toss);
  return { ...slide(state, seat, toss, [...state.bags, thrown.bag]), nextId: state.nextId + 1 };
};

/** The bags are all thrown and the beat is over: score the round and show it. */
const endRound = (state: BagState): BagState => {
  const tally = tallyRound(state.bags, state.round);
  return {
    ...state,
    phase: "tally",
    phaseTick: 0,
    lastRound: tally,
    totals: { p1: state.totals.p1 + tally.net.p1, p2: state.totals.p2 + tally.net.p2 },
  };
};

/** Bags alternate seat by seat, so each seat throws four before the round is over. */
const nextThrow = (state: BagState): BagState => {
  const left = bagsLeft(state);
  if (left.p1 + left.p2 === 0) return endRound(state);
  return { ...state, turn: state.turn === "p1" ? "p2" : "p1", phase: "aim", phaseTick: 0 };
};

/** One fixed step: the aim timer, the slide, or the tally beat. */
export const stepBag = (state: BagState, rng: Rng): BagState => {
  if (state.phase === "over") return state;
  const next = { ...state, tick: state.tick + 1, phaseTick: state.phaseTick + 1 };
  if (next.phase === "aim") {
    if (next.phaseTick < AIM_TICKS) return next;
    return slide(next, next.turn, { seat: next.turn, result: "lost", x: null, y: null });
  }
  if (next.phase === "slide") {
    const bags = stepBags(next.bags, rng);
    const settled = { ...next, bags };
    return next.phaseTick >= SLIDE_TICKS && atRest(bags) ? nextThrow(settled) : settled;
  }
  if (next.phaseTick < TALLY_TICKS) return next;
  const winner = matchWinner(next.totals, next.round);
  return winner === null ? startRound(next, next.round + 1) : { ...next, phase: "over", winner };
};

export const outcomeBag = (state: BagState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreBag = (state: BagState): PerSeat<number> => state.totals;

export const viewBag = (state: BagState, seat: Seat): BagView => ({
  you: seat,
  tick: state.tick,
  phase: state.phase,
  round: state.round,
  thrower: state.turn,
  yourTurn: state.phase === "aim" && state.turn === seat,
  aimAge: state.phase === "aim" ? state.phaseTick : 0,
  bags: state.bags,
  bagsLeft: bagsLeft(state),
  totals: state.totals,
  last: state.last,
  lastRound: state.lastRound,
  winner: state.winner,
});

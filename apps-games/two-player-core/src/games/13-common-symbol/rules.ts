import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { makeDeal, POOL_SIZE } from "./deal";
import type { SymbolState, SymbolView, TapAction } from "./types";

/** Points that win the round. */
export const POINTS_TO_WIN = 10;
/** The result of a deal stays up 0.8 s. */
export const RESULT_TICKS = 48;
/** A wrong tap locks that seat out of the deal for 1 s. */
export const LOCKOUT_TICKS = 60;
/** A deal nobody solves is dropped after 12 s. */
export const DEAL_TICKS = 720;

const none = (): PerSeat<number> => ({ p1: 0, p2: 0 });

export const initSymbols = (rng: Rng): SymbolState => ({
  deal: makeDeal(1, rng),
  phase: "open",
  scores: none(),
  tick: 0,
  openedAt: 0,
  resultUntil: 0,
  lockedUntil: none(),
  wrongTaps: none(),
  dealWinner: null,
});

export const winnerOf = (state: SymbolState): Seat | null =>
  state.scores.p1 >= POINTS_TO_WIN ? "p1" : state.scores.p2 >= POINTS_TO_WIN ? "p2" : null;

/** Ticks of lockout `seat` has left. */
export const lockLeft = (state: SymbolState, seat: Seat): number =>
  Math.max(0, state.lockedUntil[seat] - state.tick);

export const isSymbolOnCard = (state: SymbolState, seat: Seat, symbol: number): boolean =>
  state.deal.cards[seat].some((placed) => placed.symbol === symbol);

/** A tap on a symbol of your own card while the deal is open and you are not locked out. */
export const isLegalTap = (state: SymbolState, seat: Seat, action: TapAction): boolean =>
  action.type === "tap" &&
  state.phase === "open" &&
  winnerOf(state) === null &&
  lockLeft(state, seat) === 0 &&
  Number.isInteger(action.symbol) &&
  action.symbol >= 0 &&
  action.symbol < POOL_SIZE &&
  isSymbolOnCard(state, seat, action.symbol);

/** The shared symbol scores for the seat and closes the deal; any other symbol locks the seat out. */
export const applyTap = (state: SymbolState, seat: Seat, action: TapAction): SymbolState => {
  if (!isLegalTap(state, seat, action)) {
    throw new Error(`13-common-symbol: ${seat} cannot tap symbol ${action.symbol} now`);
  }
  if (action.symbol !== state.deal.shared) {
    return {
      ...state,
      lockedUntil: { ...state.lockedUntil, [seat]: state.tick + LOCKOUT_TICKS },
      wrongTaps: { ...state.wrongTaps, [seat]: state.wrongTaps[seat] + 1 },
    };
  }
  return {
    ...state,
    phase: "result",
    scores: { ...state.scores, [seat]: state.scores[seat] + 1 },
    resultUntil: state.tick + RESULT_TICKS,
    dealWinner: seat,
  };
};

/** One fixed step: ends a result beat with a new deal, and drops a deal nobody solved. */
export const stepSymbols = (state: SymbolState, rng: Rng): SymbolState => {
  const tick = state.tick + 1;
  if (winnerOf(state) !== null) return { ...state, tick };
  if (state.phase === "result") {
    if (tick < state.resultUntil) return { ...state, tick };
    return {
      ...state,
      tick,
      deal: makeDeal(state.deal.index + 1, rng),
      phase: "open",
      openedAt: tick,
      lockedUntil: none(),
      wrongTaps: none(),
      dealWinner: null,
    };
  }
  if (tick - state.openedAt >= DEAL_TICKS) {
    return { ...state, tick, phase: "result", resultUntil: tick + RESULT_TICKS, dealWinner: null };
  }
  return { ...state, tick };
};

export const outcomeOf = (state: SymbolState): RoundOutcome | null => {
  const winner = winnerOf(state);
  return winner === null ? null : { winner };
};

export const viewOf = (state: SymbolState, seat: Seat): SymbolView => ({
  you: seat,
  tick: state.tick,
  phase: state.phase,
  dealIndex: state.deal.index,
  cards: state.deal.cards,
  scores: state.scores,
  locked: { p1: lockLeft(state, "p1"), p2: lockLeft(state, "p2") },
  wrongTaps: state.wrongTaps,
  timeLeft: state.phase === "open" ? Math.max(0, DEAL_TICKS - (state.tick - state.openedAt)) : 0,
  dealWinner: state.dealWinner,
  revealed: state.phase === "result" ? state.deal.shared : null,
});

import type { PerSeat, Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { BALLS_PER_TURN, MAX_PAIRS, SUDDEN_PAIRS } from "./constants";
import { lastCup, startCups } from "./layout";
import type { Cup, CupState } from "./types";

export const cupsLeft = (state: CupState): PerSeat<number> => ({
  p1: state.cups.p1.length,
  p2: state.cups.p2.length,
});

const aim = (state: CupState, patch: Partial<CupState>): CupState => ({
  ...state,
  ...patch,
  phase: "aim",
  phaseTick: 0,
});

const finish = (state: CupState, winner: Seat | "draw"): CupState => ({
  ...state,
  winner,
  phase: "over",
  phaseTick: 0,
});

/** One cup each in the centre, a fresh pair of turns: the tie-break. */
const startSudden = (state: CupState, pair: number): CupState =>
  aim(state, {
    cups: { p1: [lastCup()], p2: [lastCup()] },
    turn: state.firstSeat,
    ballsLeft: BALLS_PER_TURN,
    sudden: pair,
  });

/** A pair is over (both seats had their turn): decide, replay a tie, or play on. */
const endPair = (state: CupState): CupState => {
  const first = state.firstSeat;
  const second = otherSeat(first);
  const firstClear = state.cups[first].length === 0;
  const secondClear = state.cups[second].length === 0;
  if (firstClear && secondClear) {
    return state.sudden >= SUDDEN_PAIRS
      ? finish(state, "draw")
      : startSudden(state, state.sudden + 1);
  }
  if (firstClear) return finish(state, first);
  if (secondClear) return finish(state, second);
  if (state.sudden > 0) {
    return state.sudden >= SUDDEN_PAIRS
      ? finish(state, "draw")
      : startSudden(state, state.sudden + 1);
  }
  const pairs = state.pairs + 1;
  if (pairs >= MAX_PAIRS) {
    const mine = state.cups[first].length;
    const theirs = state.cups[second].length;
    return finish({ ...state, pairs }, mine === theirs ? "draw" : mine < theirs ? first : second);
  }
  return aim({ ...state, pairs }, { turn: first, ballsLeft: BALLS_PER_TURN });
};

/**
 * Called when the beat after a ball is over. The same seat throws its next ball unless it has
 * none left or its cups are clear; then the other seat's turn starts, or the pair is decided.
 */
export const afterBall = (state: CupState): CupState => {
  const seat = state.turn;
  const left = state.ballsLeft - 1;
  if (left > 0 && state.cups[seat].length > 0) return aim(state, { ballsLeft: left });
  if (seat === state.firstSeat) {
    return aim(state, { turn: otherSeat(seat), ballsLeft: BALLS_PER_TURN });
  }
  return endPair(state);
};

export const freshCups = (): PerSeat<readonly Cup[]> => ({
  p1: startCups(),
  p2: startCups(),
});

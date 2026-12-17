import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import {
  CARD_COUNT,
  type CardView,
  type FlipAction,
  type PairFlipState,
  type PairFlipView,
  SYMBOL_COUNT,
} from "./types";

export const createState = ({ rng, firstSeat }: InitContext): PairFlipState => {
  const symbols = Array.from({ length: SYMBOL_COUNT }, (_, symbol) => symbol);
  return {
    layout: rng.shuffle([...symbols, ...symbols]),
    claimed: Array.from({ length: CARD_COUNT }, () => null),
    turn: firstSeat,
    first: null,
    mismatch: null,
    pairs: { p1: 0, p2: 0 },
    attempts: 0,
    history: [],
  };
};

export const pairsLeft = (state: PairFlipState): number =>
  SYMBOL_COUNT - state.pairs.p1 - state.pairs.p2;

export const isOver = (state: PairFlipState): boolean => pairsLeft(state) === 0;

/** Positions that can be flipped now: face down (a mismatch is turned back by the next flip). */
export const flippable = (state: PairFlipState): number[] => {
  const result: number[] = [];
  for (let pos = 0; pos < CARD_COUNT; pos += 1) {
    if (state.claimed[pos] === null && pos !== state.first) result.push(pos);
  }
  return result;
};

export const isLegal = (state: PairFlipState, seat: Seat, action: FlipAction): boolean => {
  if (isOver(state) || seat !== state.turn) return false;
  const pos = action?.flip;
  if (!Number.isInteger(pos) || pos < 0 || pos >= CARD_COUNT) return false;
  return state.claimed[pos] === null && pos !== state.first;
};

const claim = (state: PairFlipState, seat: Seat, a: number, b: number): PairFlipState => ({
  ...state,
  claimed: state.claimed.map((owner, pos) => (pos === a || pos === b ? seat : owner)),
  pairs: { ...state.pairs, [seat]: state.pairs[seat] + 1 },
});

/**
 * A flip. The first card of an attempt just turns up. The second either matches (the seat claims
 * the pair and goes again) or does not (both stay visible as `mismatch`, the turn passes, and the
 * next flip turns them back).
 */
export const applyFlip = (state: PairFlipState, seat: Seat, action: FlipAction): PairFlipState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`35-pair-flip: ${seat} cannot flip ${String(action?.flip)} now`);
  }
  const pos = action.flip;
  const symbol = state.layout[pos] as number;
  const shown = { pos, symbol, attempt: state.attempts };
  const base: PairFlipState = { ...state, mismatch: null, history: [...state.history, shown] };
  if (state.first === null) return { ...base, first: pos };
  const other = state.first;
  const done = { ...base, first: null, attempts: state.attempts + 1 };
  if (state.layout[other] === symbol) return claim(done, seat, other, pos);
  return { ...done, mismatch: [other, pos], turn: otherSeat(seat) };
};

export const outcome = (state: PairFlipState): RoundOutcome | null => {
  if (!isOver(state)) return null;
  const { p1, p2 } = state.pairs;
  return { winner: p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2" };
};

const cardView = (state: PairFlipState, pos: number): CardView => {
  const symbol = state.layout[pos] as number;
  const owner = state.claimed[pos] ?? null;
  if (owner !== null) return { state: "claimed", symbol, owner };
  if (pos === state.first || state.mismatch?.includes(pos)) return { state: "up", symbol };
  return { state: "down" };
};

/** Face-down cards carry no symbol, so neither a seat nor its bot can read the layout. */
export const view = (state: PairFlipState, seat: Seat): PairFlipView => ({
  you: seat,
  turn: state.turn,
  cards: state.layout.map((_, pos) => cardView(state, pos)),
  first: state.first,
  mismatch: state.mismatch,
  pairs: state.pairs,
  pairsLeft: pairsLeft(state),
  attempts: state.attempts,
  history: state.history,
});

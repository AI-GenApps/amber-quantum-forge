import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore, RoundOutcome } from "../../match/types";
import {
  BEAT_TICKS,
  BEATS_PER_THROW,
  isPick,
  judge,
  PICK_TICKS,
  type Pick,
  REVEAL_TICKS,
  type RpsAction,
  type ThrowResult,
} from "./rules";

export type RpsPhase = "pick" | "reveal" | "done";

/** A finished throw that was a tie, kept for the history strip and the bot. */
export interface PastThrow {
  readonly p1: Pick | null;
  readonly p2: Pick | null;
  readonly result: ThrowResult;
}

export interface RpsState {
  readonly phase: RpsPhase;
  /** Steps spent in the current phase. */
  readonly tick: number;
  /** Throws already tied in this round (0 for the first throw). */
  readonly throwNo: number;
  readonly picks: PerSeat<Pick | null>;
  /** The settled result of the current throw, from the reveal on. */
  readonly result: ThrowResult | null;
  /** The round winner once a throw is decided and revealed. */
  readonly winner: Seat | null;
  readonly past: readonly PastThrow[];
}

export interface RpsView {
  readonly you: Seat;
  readonly phase: RpsPhase;
  readonly tick: number;
  readonly throwNo: number;
  /** The centre count: 3, 2, 1 while picking, 0 once the choices are on show. */
  readonly beat: number;
  readonly own: Pick | null;
  /** Whether the rival has locked a choice; never which one before the reveal. */
  readonly rivalLocked: boolean;
  /** Both choices, from the reveal on. */
  readonly revealed: PastThrow | null;
  readonly past: readonly PastThrow[];
}

export type RpsCore = GameCore<RpsState, RpsAction, RpsView>;

export const initialState = (): RpsState => ({
  phase: "pick",
  tick: 0,
  throwNo: 0,
  picks: { p1: null, p2: null },
  result: null,
  winner: null,
  past: [],
});

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

export const isLegal = (state: RpsState, seat: Seat, action: RpsAction): boolean =>
  state.phase === "pick" &&
  (seat === "p1" || seat === "p2") &&
  state.picks[seat] === null &&
  isPick(action?.pick);

export const apply = (state: RpsState, seat: Seat, action: RpsAction): RpsState => {
  if (!isLegal(state, seat, action)) {
    throw new RangeError(`rock-paper-scissors: ${seat} cannot lock ${String(action?.pick)} now`);
  }
  return { ...state, picks: { ...state.picks, [seat]: action.pick } };
};

const settle = (state: RpsState): RpsState => ({
  ...state,
  phase: "reveal",
  tick: 0,
  result: judge(state.picks.p1, state.picks.p2),
});

const afterReveal = (state: RpsState): RpsState => {
  const result = state.result as ThrowResult;
  if (result === "tie") {
    const thrown: PastThrow = { ...state.picks, result };
    return {
      ...initialState(),
      throwNo: state.throwNo + 1,
      past: [...state.past, thrown],
    };
  }
  return { ...state, phase: "done", winner: result };
};

/** One fixed step: the pick span counts down, then the reveal, then a tie opens a fresh span. */
export const step = (state: RpsState): RpsState => {
  if (state.phase === "done") return state;
  const next = { ...state, tick: state.tick + 1 };
  if (state.phase === "pick") return next.tick >= PICK_TICKS ? settle(next) : next;
  return next.tick >= REVEAL_TICKS ? afterReveal(next) : next;
};

export const outcome = (state: RpsState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: RpsState, seat: Seat): RpsView => ({
  you: seat,
  phase: state.phase,
  tick: state.tick,
  throwNo: state.throwNo,
  beat:
    state.phase === "pick" ? Math.max(1, BEATS_PER_THROW - Math.floor(state.tick / BEAT_TICKS)) : 0,
  own: state.picks[seat],
  rivalLocked: state.picks[rivalOf(seat)] !== null,
  revealed:
    state.phase === "pick" || state.result === null
      ? null
      : { ...state.picks, result: state.result },
  past: state.past,
});

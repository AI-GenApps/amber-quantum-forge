import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";

/** Net lead, in notches, that wins a pull. */
export const TARGET_LEAD = 12;
/** Steps between two accepted taps of one seat: at most 30 taps a second at 60 steps a second. */
export const TAP_GAP = 2;

export interface TugAction {
  readonly type: "tap";
}

export interface TugState {
  /** Fixed steps played in this pull. */
  readonly tick: number;
  /** Notches the flag sits from the centre mark; positive is toward seat 1's end. */
  readonly rope: number;
  /** Accepted taps per seat. */
  readonly taps: PerSeat<number>;
  /** The step of each seat's last accepted tap. */
  readonly lastTap: PerSeat<number>;
  readonly winner: Seat | null;
}

/** What a seat sees: the rope turned so that positive always means "toward me". */
export interface TugView {
  readonly you: Seat;
  readonly tick: number;
  /** Notches toward this seat's own end (negative when the rival is ahead). */
  readonly pull: number;
  readonly target: number;
  readonly taps: PerSeat<number>;
  /** Whether a tap from this seat counts right now (not capped, pull still open). */
  readonly ready: boolean;
  readonly winner: Seat | null;
}

export const initTug = (): TugState => ({
  tick: 0,
  rope: 0,
  taps: { p1: 0, p2: 0 },
  lastTap: { p1: -TAP_GAP, p2: -TAP_GAP },
  winner: null,
});

const isTap = (action: unknown): action is TugAction =>
  typeof action === "object" && action !== null && (action as TugAction).type === "tap";

export const canTap = (state: TugState, seat: Seat): boolean =>
  state.winner === null && state.tick - state.lastTap[seat] >= TAP_GAP;

export const isLegalTap = (state: TugState, seat: Seat, action: TugAction): boolean =>
  isTap(action) && canTap(state, seat);

/** One accepted tap moves the flag a notch toward the tapping seat; a net lead of 12 wins the pull. */
export const applyTap = (state: TugState, seat: Seat): TugState => {
  if (!canTap(state, seat)) throw new Error(`tug of war: ${seat} cannot tap now`);
  const rope = state.rope + (seat === "p1" ? 1 : -1);
  return {
    ...state,
    rope,
    taps: { ...state.taps, [seat]: state.taps[seat] + 1 },
    lastTap: { ...state.lastTap, [seat]: state.tick },
    winner: Math.abs(rope) >= TARGET_LEAD ? seat : null,
  };
};

export const stepTug = (state: TugState): TugState => ({ ...state, tick: state.tick + 1 });

export const outcomeOf = (state: TugState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: TugState, seat: Seat): TugView => ({
  you: seat,
  tick: state.tick,
  pull: seat === "p1" ? state.rope : -state.rope,
  target: TARGET_LEAD,
  taps: state.taps,
  ready: canTap(state, seat),
  winner: state.winner,
});

/** In-pull standing for display: the notches each seat has pulled ahead (never below zero). */
export const scoreOf = (state: TugState): PerSeat<number> => ({
  p1: Math.max(0, state.rope),
  p2: Math.max(0, -state.rope),
});

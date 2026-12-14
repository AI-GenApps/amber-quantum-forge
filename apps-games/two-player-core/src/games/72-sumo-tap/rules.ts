import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";

/** Ring edge toward each end, in quarter-units (100 units). */
export const RING_EDGE = 400;
/** Steps over which accepted taps count as push power (0.5 s). */
export const POWER_WINDOW = 30;
/** Steps between two accepted taps of one seat: at most 30 taps a second. */
export const TAP_GAP = 2;
/** A bout lasts at most 30 s; after that the leader wins (sudden death on an exact zero). */
export const BOUT_CAP = 1800;

export interface SumoAction {
  readonly type: "tap";
}

export interface SumoState {
  /** Fixed steps played in this bout. */
  readonly tick: number;
  /** Quarter-units from the centre mark; positive is toward seat 2's end (seat 1 is winning). */
  readonly position: number;
  /** The steps of each seat's accepted taps still inside the power span. */
  readonly recent: PerSeat<readonly number[]>;
  /** Accepted taps per seat in this bout. */
  readonly taps: PerSeat<number>;
  /** The step of each seat's last accepted tap. */
  readonly lastTap: PerSeat<number>;
  readonly winner: Seat | null;
}

/** What a seat sees; `lead` is turned so that positive always means "I am pushing the rival out". */
export interface SumoView {
  readonly you: Seat;
  readonly tick: number;
  readonly lead: number;
  readonly edge: number;
  /** Push power per seat, 0 to 15. */
  readonly power: PerSeat<number>;
  readonly taps: PerSeat<number>;
  /** Whether a tap from this seat counts right now (not capped, bout still open). */
  readonly ready: boolean;
  readonly winner: Seat | null;
}

export const initSumo = (): SumoState => ({
  tick: 0,
  position: 0,
  recent: { p1: [], p2: [] },
  taps: { p1: 0, p2: 0 },
  lastTap: { p1: -TAP_GAP, p2: -TAP_GAP },
  winner: null,
});

const isTap = (action: unknown): action is SumoAction =>
  typeof action === "object" && action !== null && (action as SumoAction).type === "tap";

export const canTap = (state: SumoState, seat: Seat): boolean =>
  state.winner === null && state.tick - state.lastTap[seat] >= TAP_GAP;

export const isLegalTap = (state: SumoState, seat: Seat, action: SumoAction): boolean =>
  isTap(action) && canTap(state, seat);

/** Push power of a seat: its accepted taps in the last 30 steps. */
export const powerOf = (state: SumoState, seat: Seat): number =>
  state.recent[seat].filter((at) => state.tick - at <= POWER_WINDOW).length;

export const applyTap = (state: SumoState, seat: Seat): SumoState => {
  if (!canTap(state, seat)) throw new Error(`sumo tap: ${seat} cannot tap now`);
  return {
    ...state,
    recent: { ...state.recent, [seat]: [...state.recent[seat], state.tick] },
    taps: { ...state.taps, [seat]: state.taps[seat] + 1 },
    lastTap: { ...state.lastTap, [seat]: state.tick },
  };
};

const clampEdge = (value: number): number => Math.max(-RING_EDGE, Math.min(RING_EDGE, value));

/** The seat that has pushed the position toward the rival's end, or null on the centre mark. */
const leaderOf = (position: number): Seat | null =>
  position > 0 ? "p1" : position < 0 ? "p2" : null;

/**
 * One fixed step. The position moves by the difference of the two push powers, toward the rival of
 * the stronger seat. Reaching an edge ends the bout; at the cap the leader wins, and an exact zero
 * plays on (sudden death) until the position leaves the centre.
 */
export const stepSumo = (state: SumoState): SumoState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const recent = {
    p1: state.recent.p1.filter((at) => tick - at <= POWER_WINDOW),
    p2: state.recent.p2.filter((at) => tick - at <= POWER_WINDOW),
  };
  const position = clampEdge(state.position + recent.p1.length - recent.p2.length);
  let winner: Seat | null = null;
  if (position >= RING_EDGE) winner = "p1";
  else if (position <= -RING_EDGE) winner = "p2";
  else if (tick >= BOUT_CAP) winner = leaderOf(position);
  return { ...state, tick, recent, position, winner };
};

export const outcomeOf = (state: SumoState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: SumoState, seat: Seat): SumoView => ({
  you: seat,
  tick: state.tick,
  lead: seat === "p1" ? state.position : -state.position,
  edge: RING_EDGE,
  power: { p1: powerOf(state, "p1"), p2: powerOf(state, "p2") },
  taps: state.taps,
  ready: canTap(state, seat),
  winner: state.winner,
});

/** In-bout standing for display: how far each seat has shoved the position toward the rival's edge. */
export const scoreOf = (state: SumoState): PerSeat<number> => ({
  p1: Math.max(0, state.position),
  p2: Math.max(0, -state.position),
});

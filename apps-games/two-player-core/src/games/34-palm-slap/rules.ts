import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  DODGE_HOLD,
  LIVE_STEPS,
  type PalmAction,
  type PalmState,
  type PalmView,
  SLAP_FLIGHT,
} from "./types";

export const initPalm = (firstSeat: Seat): PalmState => ({
  tick: 0,
  phase: "ready",
  phaseTick: 0,
  attacker: firstSeat,
  exchange: 1,
  scores: { p1: 0, p2: 0 },
  slapAt: null,
  dodgeAt: null,
  verdict: null,
  scorer: null,
  winner: null,
});

const isTap = (action: unknown): action is PalmAction =>
  typeof action === "object" && action !== null && (action as PalmAction).type === "tap";

/**
 * A tap counts only in the live phase, once per seat per exchange: the attacker's tap is the slap
 * (before the 3 s run out), the defender's tap is the dodge.
 */
export const canAct = (state: PalmState, seat: Seat): boolean => {
  if (state.winner !== null || state.phase !== "live") return false;
  if (seat === state.attacker) return state.slapAt === null && state.phaseTick < LIVE_STEPS;
  return state.dodgeAt === null;
};

export const isLegalTap = (state: PalmState, seat: Seat, action: PalmAction): boolean =>
  isTap(action) && canAct(state, seat);

export const applyTap = (state: PalmState, seat: Seat): PalmState => {
  if (!canAct(state, seat)) throw new Error(`palm slap: ${seat} cannot tap now`);
  return seat === state.attacker
    ? { ...state, slapAt: state.phaseTick }
    : { ...state, dodgeAt: state.phaseTick };
};

/** Whether the defender's hand is away at live step `at`. */
export const dodgeCovers = (state: PalmState, at: number): boolean =>
  state.dodgeAt !== null && state.dodgeAt <= at && at < state.dodgeAt + DODGE_HOLD;

export const outcomeOf = (state: PalmState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: PalmState): PerSeat<number> => state.scores;

/** How far the slap is on its way: 1 once the exchange is over, null before it is launched. */
const flightOf = (state: PalmState): number | null => {
  if (state.slapAt === null) return null;
  if (state.phase !== "live") return 1;
  return Math.min(1, (state.phaseTick - state.slapAt) / SLAP_FLIGHT);
};

export const viewOf = (state: PalmState, seat: Seat): PalmView => {
  const live = state.phase === "live";
  const t = live ? state.phaseTick : 0;
  const flight = flightOf(state);
  return {
    you: seat,
    tick: state.tick,
    phase: state.phase,
    role: seat === state.attacker ? "attacker" : "defender",
    t,
    ringLeft: state.phase === "ready" ? 1 : live ? 1 - Math.min(1, t / LIVE_STEPS) : 0,
    slapAt: state.slapAt,
    dodgeAt: state.dodgeAt,
    flight,
    dodgeActive: state.phase === "live" && dodgeCovers(state, state.phaseTick),
    canAct: canAct(state, seat),
    scores: state.scores,
    exchange: state.exchange,
    verdict: state.verdict,
    scorer: state.scorer,
    winner: state.winner,
  };
};

import { otherSeat, type Seat } from "../../match/seats";
import { dodgeCovers } from "./rules";
import {
  DODGE_HOLD,
  LIVE_STEPS,
  MAX_EXCHANGES,
  type PalmState,
  READY_STEPS,
  RESULT_STEPS,
  SLAP_FLIGHT,
  TARGET_POINTS,
  type Verdict,
} from "./types";

/** Who wins the game after an exchange, if it is decided. */
const decide = (state: PalmState): Seat | "draw" | null => {
  if (state.scores.p1 >= TARGET_POINTS) return "p1";
  if (state.scores.p2 >= TARGET_POINTS) return "p2";
  if (state.exchange < MAX_EXCHANGES) return null;
  if (state.scores.p1 === state.scores.p2) return "draw";
  return state.scores.p1 > state.scores.p2 ? "p1" : "p2";
};

/** Ends the exchange with a verdict; the seat that scored (if any) gets the point. */
const conclude = (state: PalmState, verdict: Verdict, scorer: Seat | null): PalmState => {
  const scores =
    scorer === null ? state.scores : { ...state.scores, [scorer]: state.scores[scorer] + 1 };
  const done = { ...state, scores, verdict, scorer, phase: "result" as const, phaseTick: 0 };
  return { ...done, winner: decide(done) };
};

/**
 * One live step, resolved in the rules' order on the pre-increment exchange clock `t` (so every
 * tap made on step `t` counts):
 * 1. a slap lands while the dodge is active: a miss;
 * 2. a slap lands while the defender's hand is out: the attacker scores;
 * 3. the dodge span ends with no slap launched: a flinch, the attacker scores;
 * 4. 3 s pass with no slap and no dodge: a freeze, the defender scores.
 * A dodge still active when the 3 s run out with no slap is a flinch too.
 */
const stepLive = (state: PalmState): PalmState => {
  const { slapAt, dodgeAt, phaseTick: t, attacker } = state;
  if (slapAt !== null) {
    if (t < slapAt + SLAP_FLIGHT) return { ...state, phaseTick: t + 1 };
    return dodgeCovers(state, t) ? conclude(state, "miss", null) : conclude(state, "hit", attacker);
  }
  const windowOver = dodgeAt !== null && t >= dodgeAt + DODGE_HOLD;
  if (t < LIVE_STEPS && !windowOver) return { ...state, phaseTick: t + 1 };
  return dodgeAt === null
    ? conclude(state, "freeze", otherSeat(attacker))
    : conclude(state, "flinch", attacker);
};

/** The next exchange: the seats swap roles and a new ready beat starts. */
const nextExchange = (state: PalmState): PalmState => ({
  ...state,
  phase: "ready",
  phaseTick: 0,
  attacker: otherSeat(state.attacker),
  exchange: state.exchange + 1,
  slapAt: null,
  dodgeAt: null,
  verdict: null,
  scorer: null,
});

export const stepPalm = (state: PalmState): PalmState => {
  if (state.winner !== null) return state;
  const next = { ...state, tick: state.tick + 1 };
  if (state.phase === "live") return stepLive(next);
  const length = state.phase === "ready" ? READY_STEPS : RESULT_STEPS;
  if (state.phaseTick + 1 < length) return { ...next, phaseTick: state.phaseTick + 1 };
  return state.phase === "ready" ? { ...next, phase: "live", phaseTick: 0 } : nextExchange(next);
};

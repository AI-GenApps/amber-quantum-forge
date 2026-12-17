import type { Rng } from "@web-games/kit";
import {
  advanceRound,
  armRound,
  drawDelay,
  pressRound,
  type ReactionConfig,
} from "../../kits/reaction";
import { otherSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { GemAction, GemState, GemView } from "./types";

/** All durations in steps (60 per second). */
export const WAIT_MIN_SECONDS = 1.5;
export const WAIT_MAX_SECONDS = 4.5;
export const MAX_FLICKERS = 2;
export const FLICKER_TICKS = 15;
/** No flicker may touch the last 0.4 s before the lid opens. */
export const FLICKER_QUIET_TICKS = 24;
const FLICKER_SPACING = 30;
const FLICKER_EDGE = 10;
/** Nobody grabs within 5 s after the lid opens: the round is void and re-armed. */
export const CUE_TIMEOUT_TICKS = 300;

const CONFIG: ReactionConfig = {
  falseStart: { kind: "forfeit" },
  cueTimeout: CUE_TIMEOUT_TICKS,
};

const NOBODY = { p1: false, p2: false } as const;

/** Decoy flickers for a wait that lasts `wait` steps: 0 to 2, apart from each other and from the open. */
export const planFlickers = (rng: Rng, now: number, wait: number): number[] => {
  const last = wait - FLICKER_QUIET_TICKS - FLICKER_TICKS;
  const count = last < FLICKER_EDGE ? 0 : rng.int(MAX_FLICKERS + 1);
  const starts: number[] = [];
  for (let i = 0; i < count; i += 1) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const start = rng.range(FLICKER_EDGE, last);
      if (starts.every((other) => Math.abs(other - start) >= FLICKER_SPACING)) {
        starts.push(start);
        break;
      }
    }
  }
  return starts.sort((a, b) => a - b).map((start) => now + start);
};

/** A fresh wait: the lid closes for 1.5 to 4.5 s, with decoy flickers drawn up front. */
const arm = (state: GemState, rng: Rng): GemState => {
  const wait = Math.round(
    drawDelay(rng, { min: WAIT_MIN_SECONDS * 60, max: WAIT_MAX_SECONDS * 60 }),
  );
  return {
    ...state,
    round: armRound(state.tick, wait),
    flickers: planFlickers(rng, state.tick, wait),
    early: NOBODY,
    grabbed: NOBODY,
    arms: state.arms + 1,
  };
};

const emptyState = (): GemState => ({
  tick: 0,
  round: armRound(0, 0),
  flickers: [],
  early: NOBODY,
  grabbed: NOBODY,
  arms: 0,
  verdict: null,
  grabs: { p1: 0, p2: 0 },
  winner: null,
});

export const initGem = (rng: Rng): GemState => arm(emptyState(), rng);

export const isLegal = (state: GemState, seat: Seat, action: GemAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action?.type === "grab" &&
  !state.early[seat] &&
  !state.grabbed[seat] &&
  state.round.phase !== "decided";

/**
 * A grab. Grabs are written down here and settled in the next `step`. Before the lid opens a grab
 * is a false start: if both seats jumped the gun in the same step the wait is void, otherwise the
 * other seat wins. After it opens the first grab wins; two grabs in the same step are a tie that a
 * seeded coin breaks, so neither seat gains from having its input read first.
 */
export const apply = (state: GemState, seat: Seat, action: GemAction): GemState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`47-gem-snatch: ${seat} cannot grab now`);
  }
  const current = advanceRound(state.round, state.tick, CONFIG);
  if (current.phase === "waiting") {
    return { ...state, round: current, early: { ...state.early, [seat]: true } };
  }
  if (current.phase !== "cued") return { ...state, round: current };
  return { ...state, round: current, grabbed: { ...state.grabbed, [seat]: true } };
};

/** Settles the grabs made after the lid opened since the last step. */
const settleGrabs = (state: GemState, rng: Rng): GemState => {
  const { p1, p2 } = state.grabbed;
  if (!p1 && !p2) return state;
  const seat: Seat = p1 && p2 ? (rng.chance(0.5) ? "p1" : "p2") : p1 ? "p1" : "p2";
  const result = pressRound(state.round, seat, state.tick, CONFIG);
  return {
    ...state,
    round: result.round,
    grabbed: NOBODY,
    verdict: "grab",
    grabs: { ...state.grabs, [seat]: 1 },
    winner: seat,
  };
};

const settleEarly = (state: GemState): GemState => {
  const { p1, p2 } = state.early;
  if (!p1 && !p2) return state;
  if (p1 && p2)
    return {
      ...state,
      early: NOBODY,
      round: { ...state.round, phase: "decided", verdict: "void" },
    };
  const loser: Seat = p1 ? "p1" : "p2";
  const winner = otherSeat(loser);
  return {
    ...state,
    early: NOBODY,
    verdict: "false-start",
    grabs: { ...state.grabs, [winner]: 1 },
    winner,
    round: { ...state.round, phase: "decided", winner, verdict: "false-start" },
  };
};

/** One step: grabs after the open are settled, time passes, the lid opens when due, early grabs are settled and a void wait is re-armed. */
export const step = (state: GemState, rng: Rng): GemState => {
  if (state.winner !== null) return state;
  const grabbed = settleGrabs(state, rng);
  if (grabbed.winner !== null) return { ...grabbed, tick: state.tick + 1 };
  const ticked: GemState = { ...state, tick: state.tick + 1 };
  const settled = settleEarly({
    ...ticked,
    round: advanceRound(ticked.round, ticked.tick, CONFIG),
  });
  if (settled.winner === null && settled.round.phase === "decided") {
    return arm({ ...settled, verdict: "void" }, rng);
  }
  return settled;
};

export const outcome = (state: GemState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** Index of the flicker being shown at `tick`, or -1. */
const flickerAt = (state: GemState, tick: number): number =>
  state.flickers.findIndex((start) => tick >= start && tick < start + FLICKER_TICKS);

export const view = (state: GemState, seat: Seat): GemView => {
  const open = state.round.phase === "cued" || state.round.verdict === "reaction";
  const waiting = state.round.phase === "waiting";
  return {
    you: seat,
    tick: state.tick,
    phase: state.round.phase === "idle" ? "waiting" : state.round.phase,
    lid: open ? "open" : "closed",
    flicker: waiting && flickerAt(state, state.tick) >= 0,
    flickerCount: waiting ? state.flickers.filter((start) => start <= state.tick).length : 0,
    arms: state.arms,
    cueAge: open ? state.tick - state.round.cueAt : null,
    verdict: state.verdict,
    grabs: state.grabs,
    winner: state.winner,
  };
};

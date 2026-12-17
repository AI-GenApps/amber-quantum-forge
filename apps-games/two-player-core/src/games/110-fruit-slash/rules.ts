import type { Rng } from "@web-games/kit";
import { drawDelay } from "../../kits/reaction";
import { SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  DECOYS,
  FRUITS,
  type Icon,
  type SlashAction,
  type SlashState,
  type SlashView,
} from "./types";

/** Steps (60 per second). */
export const POINTS_TO_WIN = 10;
export const GAP_MIN_SECONDS = 0.5;
export const GAP_MAX_SECONDS = 1.4;
/** An icon shows for 1.2 s. */
export const ICON_TICKS = 72;
/** The beat after a slice, before the next gap starts. */
export const SLICED_TICKS = 30;
/** A false tap locks that seat out for 0.5 s. */
export const LOCKOUT_TICKS = 30;
/** Share of icons that are fruits. */
export const FRUIT_CHANCE = 0.35;

const gapTicks = (rng: Rng): number =>
  Math.round(drawDelay(rng, { min: GAP_MIN_SECONDS * 60, max: GAP_MAX_SECONDS * 60 }));

const drawIcon = (rng: Rng): Icon =>
  rng.chance(FRUIT_CHANCE)
    ? { kind: "fruit", name: rng.pick(FRUITS) }
    : { kind: "decoy", name: rng.pick(DECOYS) };

export const initSlash = (rng: Rng): SlashState => ({
  tick: 0,
  phase: "gap",
  age: 0,
  gapLength: gapTicks(rng),
  icon: null,
  shown: 0,
  scores: { p1: 0, p2: 0 },
  locks: { p1: 0, p2: 0 },
  claims: { p1: false, p2: false },
  slicedBy: null,
  faults: { p1: 0, p2: 0 },
  winner: null,
});

export const isLegal = (state: SlashState, seat: Seat, action: SlashAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action?.type === "slash" &&
  state.locks[seat] === 0 &&
  !state.claims[seat];

/**
 * A tap. On a fruit it claims the slice, settled in the next `step`: the seat that tapped scores,
 * and if both seats tapped on the same step a seeded coin picks who. On a decoy or a blank gap it is a false tap: one point
 * lost (never below zero) and a lockout of 0.5 s. In the beat right after a slice taps are ignored,
 * so a player who was a moment too slow is not punished.
 */
export const apply = (state: SlashState, seat: Seat, action: SlashAction): SlashState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`110-fruit-slash: ${seat} cannot slash now`);
  }
  if (state.phase === "sliced") return state;
  if (state.phase === "icon" && state.icon?.kind === "fruit") {
    return { ...state, claims: { ...state.claims, [seat]: true } };
  }
  return {
    ...state,
    scores: { ...state.scores, [seat]: Math.max(0, state.scores[seat] - 1) },
    locks: { ...state.locks, [seat]: LOCKOUT_TICKS },
    faults: { ...state.faults, [seat]: state.faults[seat] + 1 },
  };
};

const nextGap = (state: SlashState, rng: Rng): SlashState => ({
  ...state,
  phase: "gap",
  age: 0,
  gapLength: gapTicks(rng),
  icon: null,
  slicedBy: null,
});

/** Gives the fruit to the seat that claimed it this step; a seeded coin breaks a same-step tie. */
const settleClaims = (state: SlashState, rng: Rng): SlashState => {
  const { p1, p2 } = state.claims;
  if (!p1 && !p2) return state;
  const seat: Seat = p1 && p2 ? (rng.chance(0.5) ? "p1" : "p2") : p1 ? "p1" : "p2";
  const points = state.scores[seat] + 1;
  return {
    ...state,
    phase: "sliced",
    age: 0,
    claims: { p1: false, p2: false },
    slicedBy: seat,
    scores: { ...state.scores, [seat]: points },
    winner: points >= POINTS_TO_WIN ? seat : null,
  };
};

/** One fixed step: fruit claims are settled, lockouts count down, then the gap, the icon and the slice beat run their course. */
export const step = (current: SlashState, rng: Rng): SlashState => {
  if (current.winner !== null) return current;
  const state = settleClaims(current, rng);
  if (state.winner !== null) return { ...state, tick: state.tick + 1 };
  const aged: SlashState = {
    ...state,
    tick: state.tick + 1,
    age: state.age + 1,
    locks: {
      p1: Math.max(0, state.locks.p1 - 1),
      p2: Math.max(0, state.locks.p2 - 1),
    },
  };
  if (aged.phase === "gap" && aged.age >= aged.gapLength) {
    return { ...aged, phase: "icon", age: 0, icon: drawIcon(rng), shown: aged.shown + 1 };
  }
  if (aged.phase === "icon" && aged.age >= ICON_TICKS) return nextGap(aged, rng);
  if (aged.phase === "sliced" && aged.age >= SLICED_TICKS) return nextGap(aged, rng);
  return aged;
};

export const outcome = (state: SlashState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: SlashState, seat: Seat): SlashView => ({
  you: seat,
  tick: state.tick,
  phase: state.phase,
  icon: state.icon,
  iconAge: state.phase === "icon" ? state.age : null,
  shown: state.shown,
  scores: state.scores,
  lock: state.locks[seat],
  faults: state.faults,
  slicedBy: state.slicedBy,
  winner: state.winner,
});

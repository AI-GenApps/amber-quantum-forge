import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { Branch } from "./types";
import {
  CHOP_GAP,
  type ChopAction,
  ROUND_CAP,
  type Side,
  STUN_STEPS,
  type TimberState,
  type TimberView,
  TREE_SEGMENTS,
  VIEW_SEGMENTS,
} from "./types";

export const initTimber = (tree: readonly Branch[]): TimberState => ({
  tick: 0,
  trees: { p1: tree, p2: tree },
  chopped: { p1: 0, p2: 0 },
  side: { p1: "left", p2: "left" },
  stun: { p1: 0, p2: 0 },
  lastChop: { p1: -CHOP_GAP, p2: -CHOP_GAP },
  hits: { p1: 0, p2: 0 },
  winner: null,
});

const isChop = (action: unknown): action is ChopAction => {
  if (typeof action !== "object" || action === null) return false;
  const { type, side } = action as ChopAction;
  return type === "chop" && (side === "left" || side === "right");
};

/** A chop counts when the round is open, the seat is not stunned and the 4-step cap has passed. */
export const canChop = (state: TimberState, seat: Seat): boolean =>
  state.winner === null && state.stun[seat] === 0 && state.tick - state.lastChop[seat] >= CHOP_GAP;

export const isLegalChop = (state: TimberState, seat: Seat, action: ChopAction): boolean =>
  isChop(action) && canChop(state, seat);

const withSeat = <T>(map: PerSeat<T>, seat: Seat, value: T): PerSeat<T> => ({
  ...map,
  [seat]: value,
});

/**
 * Chops the lowest segment from `action.side`. The tree drops one segment; if the segment now at
 * head height has a branch on the side the woodcutter stands, he is hit: the branch is knocked off
 * and the seat is stunned. The 25th chop fells the tree and wins the round at once.
 */
export const applyChop = (state: TimberState, seat: Seat, action: ChopAction): TimberState => {
  if (!isLegalChop(state, seat, action)) throw new Error(`timber tap: ${seat} cannot chop now`);
  const chopped = state.chopped[seat] + 1;
  const base: TimberState = {
    ...state,
    chopped: withSeat(state.chopped, seat, chopped),
    side: withSeat(state.side, seat, action.side),
    lastChop: withSeat(state.lastChop, seat, state.tick),
  };
  if (chopped >= TREE_SEGMENTS) return { ...base, winner: seat };
  const tree = state.trees[seat];
  if (tree[chopped] !== action.side) return base;
  const knocked = tree.map((b, i) => (i === chopped ? "none" : b));
  return {
    ...base,
    trees: withSeat(state.trees, seat, knocked),
    stun: withSeat(state.stun, seat, STUN_STEPS),
    hits: withSeat(state.hits, seat, state.hits[seat] + 1),
  };
};

const guardWinner = (chopped: PerSeat<number>): Seat | "draw" =>
  chopped.p1 === chopped.p2 ? "draw" : chopped.p1 > chopped.p2 ? "p1" : "p2";

/** One fixed step: stuns wear off; at the guard the seat with more segments chopped wins. */
export const stepTimber = (state: TimberState): TimberState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const stun = { p1: Math.max(0, state.stun.p1 - 1), p2: Math.max(0, state.stun.p2 - 1) };
  const winner = tick >= ROUND_CAP ? guardWinner(state.chopped) : null;
  return { ...state, tick, stun, winner };
};

export const outcomeOf = (state: TimberState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: TimberState): PerSeat<number> => state.chopped;

export const viewOf = (state: TimberState, seat: Seat): TimberView => ({
  you: seat,
  tick: state.tick,
  segments: state.trees[seat].slice(state.chopped[seat], state.chopped[seat] + VIEW_SEGMENTS),
  side: state.side[seat],
  chopped: state.chopped,
  stun: state.stun[seat],
  ready: canChop(state, seat),
  winner: state.winner,
});

/** The side that is safe to chop from, given the segment that will drop to head height. */
export const safeSide = (danger: Branch | undefined): Side | null =>
  danger === "left" ? "right" : danger === "right" ? "left" : null;

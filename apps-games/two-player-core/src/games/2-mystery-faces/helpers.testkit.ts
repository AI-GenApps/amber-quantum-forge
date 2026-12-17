import type { Seat } from "../../match/seats";
import { core, type DeductionAction, type DeductionState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): DeductionState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

export const act = (state: DeductionState, seat: Seat, action: DeductionAction): DeductionState =>
  core.apply(state, seat, action, { rng: createRng(0) });

/** Both seats have picked; the first seat is to ask. */
export const picked = (first: Seat = "p1", mine = 3, theirs = 11, seed = 1): DeductionState => {
  let state = fresh(first, seed);
  state = act(state, first, { kind: "pick", face: mine });
  return act(state, first === "p1" ? "p2" : "p1", { kind: "pick", face: theirs });
};

export const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
};

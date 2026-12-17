import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { FlipAction, FlipState, Wrestler } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): FlipState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** The same round with no wind, so only the wrestlers move the lean. */
export const calm = (seed = 1): FlipState => ({ ...fresh(seed), wind: { level: "none", dir: 1 } });

export const act = (state: FlipState, seat: Seat, action: FlipAction): FlipState =>
  core.apply(state, seat, action, { rng: createRng(0) });

export const hop = (state: FlipState, seat: Seat): FlipState => act(state, seat, { type: "hop" });

/** Steps the round `steps` times, or until it is over. */
export const wait = (state: FlipState, steps: number): FlipState => {
  const context = { rng: createRng(0) };
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

export const withWrestler = (
  state: FlipState,
  seat: Seat,
  wrestler: Partial<Wrestler>,
): FlipState => ({
  ...state,
  wrestlers: { ...state.wrestlers, [seat]: { ...state.wrestlers[seat], ...wrestler } },
});

/** Steps until `done(state)` holds (or the round is over, or `limit` steps). */
export const until = (
  state: FlipState,
  done: (s: FlipState) => boolean,
  limit = 3000,
): FlipState => {
  let next = state;
  for (let i = 0; i < limit && !done(next) && core.outcome(next) === null; i += 1)
    next = wait(next, 1);
  return next;
};

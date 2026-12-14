import type { Seat } from "../../match/seats";
import { core, type GemState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): GemState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const wait = (state: GemState, steps: number, seed = 5): GemState => {
  const context = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const grab = (state: GemState, seat: Seat): GemState =>
  core.apply(state, seat, { type: "grab" }, { rng: createRng(0) });

/** Steps from now until the lid opens. */
export const untilCue = (state: GemState): number => state.round.cueAt - state.tick;

/** Runs until the lid is open (the step on which the cue shows). */
export const toCue = (state: GemState): GemState => wait(state, untilCue(state));

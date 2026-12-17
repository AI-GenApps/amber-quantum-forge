import type { Seat } from "../../match/seats";
import { initialState } from "./rules";
import type { CannonState } from "./types";

/**
 * Test fixtures: a round state to start from. Lives next to the tests; the runtime core does not
 * import it. The kit is loaded dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number) => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): CannonState =>
  initialState({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

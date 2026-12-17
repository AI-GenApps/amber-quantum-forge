import type { Seat } from "../../match/seats";
import { core, type DotsState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): DotsState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** Draws the lines in order, each by the seat whose turn it is. */
export const draw = (lines: readonly number[], from: DotsState = fresh()): DotsState =>
  lines.reduce(
    (state, line) => core.apply(state, state.turn, { line }, { rng: createRng(0) }),
    from,
  );

/** Draws random legal lines for `plies` lines, or until the round is decided. */
export const randomPosition = (seed: number, plies: number): DotsState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};

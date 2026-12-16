import type { Seat } from "../../match/seats";
import { core, type FourAction, type FourState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): FourState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** Plays the columns in order, alternating seats from the state's own turn. */
export const play = (columns: readonly number[], from: FourState = fresh()): FourState =>
  columns.reduce(
    (state, column) => core.apply(state, state.turn, { column }, { rng: createRng(0) }),
    from,
  );

export const playString = (moves: string, from?: FourState): FourState =>
  play([...moves].map(Number), from);

export const randomPosition = (seed: number, plies: number): FourState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action: FourAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};

import type { Seat } from "../../match/seats";
import { core, type NimAction, type NimState } from "./index";
import { COLUMNS } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): NimState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** Plays the runs in order, alternating seats from the state's own turn. */
export const play = (runs: readonly NimAction[], from: NimState = fresh()): NimState =>
  runs.reduce((state, run) => core.apply(state, state.turn, run, { rng: createRng(0) }), from);

/** A state with exactly the given bubbles pressed (row-major flags written as rows of "x" and "."). */
export const sheet = (rows: readonly string[], turn: Seat = "p1"): NimState => {
  const pressed = rows.flatMap((row) => [...row].map((ch) => ch === "x"));
  return { ...fresh(turn), pressed, left: pressed.filter((p) => !p).length };
};

/** A full-width row of six: `fullRow(2)` presses every bubble of row 2. */
export const fullRow = (row: number): NimAction => ({ row, from: 0, to: COLUMNS - 1 });

export const randomPosition = (seed: number, plies: number): NimState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action: NimAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};

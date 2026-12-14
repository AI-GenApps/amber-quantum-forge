import type { Seat } from "../../match/seats";
import { cellAt } from "./geometry";
import { core } from "./index";
import type { Orient, WallAction, WallDashAction, WallDashState, WallPlacement } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;
export { cellAt as cell };

export const fresh = (firstSeat: Seat = "p1", seed = 1): WallDashState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** A fresh state with some fields replaced. */
export const custom = (patch: Partial<WallDashState>): WallDashState => ({ ...fresh(), ...patch });

export const wallList = (
  specs: readonly (readonly [Orient, number, number])[],
  seat: Seat = "p1",
): WallPlacement[] => specs.map(([orient, row, col]) => ({ orient, row, col, seat }));

/** The acting seat plays `action`. */
export const act = (state: WallDashState, action: WallDashAction): WallDashState =>
  core.apply(state, state.turn, action, { rng: createRng(0) });

export const step = (to: number): WallDashAction => ({ kind: "move", to });
export const wall = (orient: Orient, row: number, col: number): WallAction => ({
  kind: "wall",
  orient,
  row,
  col,
});

/** Plays random legal actions from a fresh state for `plies` turns (fewer if the round ends). */
export const randomPosition = (seed: number, plies: number): WallDashState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const moves = core.legalActions?.(state, state.turn) ?? [];
    state = core.apply(state, state.turn, rng.pick(moves), { rng });
  }
  return state;
};

export const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
};

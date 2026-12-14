import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { findTrios } from "./cards";
import { createTriMatchCore, type TriAction, type TriState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);
export const core = createTriMatchCore();

export const fresh = (seed = 1): TriState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

/** Plays `actions` for `seat` in order, requiring each to be legal. */
export const play = (state: TriState, seat: Seat, ...actions: TriAction[]): TriState =>
  actions.reduce((current, action) => {
    if (!core.isLegal(current, seat, action)) throw new Error(`illegal ${JSON.stringify(action)}`);
    return core.apply(current, seat, action, { rng: makeRng(1) });
  }, state);

export const ctx = { rng: makeRng(1) };

export const advance = (state: TriState, steps: number): TriState => {
  let current = state;
  for (let i = 0; i < steps; i += 1) current = core.step?.(current, ctx) ?? current;
  return current;
};

/** The first trio on the table, as table indexes. */
export const trioOf = (state: TriState): readonly [number, number, number] => {
  const found = findTrios(state.table)[0];
  if (!found) throw new Error("no trio on the table");
  return found;
};

/** A triple of table indexes that is not a trio. */
export const missOf = (state: TriState): readonly [number, number, number] => {
  const trios = findTrios(state.table).map((t) => t.join());
  for (let i = 0; i < state.table.length; i += 1) {
    for (let j = i + 1; j < state.table.length; j += 1) {
      for (let k = j + 1; k < state.table.length; k += 1) {
        if (!trios.includes([i, j, k].join())) return [i, j, k];
      }
    }
  }
  throw new Error("every triple is a trio");
};

export const claimAndPick = (state: TriState, seat: Seat, picks: readonly number[]): TriState =>
  play(state, seat, { type: "claim" }, ...picks.map((card): TriAction => ({ type: "pick", card })));

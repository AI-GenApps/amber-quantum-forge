import type { Seat } from "../../match/seats";
import { core, type ToppingAction, type ToppingState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

/** A fresh round of the given round number (3 or 4 toppings). */
export const fresh = (round = 3, seed = 1): ToppingState =>
  core.init({
    seed,
    options: { round },
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const act = (state: ToppingState, seat: Seat, action: ToppingAction): ToppingState =>
  core.apply(state, seat, action, { rng: createRng(0) });

export const run = (state: ToppingState, steps: number): ToppingState => {
  let current = state;
  for (let i = 0; i < steps; i += 1)
    current = core.step?.(current, { rng: createRng(0) }) ?? current;
  return current;
};

/** The state on the first step of the build phase. */
export const building = (round = 3, seed = 1): ToppingState => {
  const state = fresh(round, seed);
  return run(state, state.buildAt);
};

export const placeAll = (
  state: ToppingState,
  seat: Seat,
  toppings: readonly number[],
): ToppingState => toppings.reduce((s, topping) => act(s, seat, { type: "place", topping }), state);

/** Places the whole pattern for `seat` without ringing. */
export const solved = (state: ToppingState, seat: Seat): ToppingState =>
  placeAll(state, seat, state.pattern);

export const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
};

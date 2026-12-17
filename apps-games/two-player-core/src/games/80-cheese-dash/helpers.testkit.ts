import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { CheeseState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): CheeseState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const press = (state: CheeseState, seat: Seat, down = true): CheeseState =>
  core.apply(state, seat, { type: "press", down }, context);

export const wait = (state: CheeseState, steps: number): CheeseState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

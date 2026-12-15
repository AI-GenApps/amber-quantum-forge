import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { carClashCore as core } from "./index";
import type { Car, CarAction, CarState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1): CarState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: makeRng(1) };

export const wait = (state: CarState, steps: number): CarState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: CarState, seat: Seat, action: CarAction): CarState =>
  core.apply(state, seat, action, context);

export const drive = (seat: Seat, on: boolean): CarAction => ({ type: "drive", seat, on });
export const jump = (seat: Seat): CarAction => ({ type: "jump", seat });

/** A state with one car replaced by hand. */
export const withCar = (state: CarState, seat: Seat, car: Partial<Car>): CarState => ({
  ...state,
  cars: { ...state.cars, [seat]: { ...state.cars[seat], ...car } },
});

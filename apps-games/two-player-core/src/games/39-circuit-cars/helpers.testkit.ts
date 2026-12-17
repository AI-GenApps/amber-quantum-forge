import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { type Car, type CarAction, type CarState, core } from "./index";
import { startRace } from "./rules";

/**
 * Test helpers, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

/** A fresh race with `firstSeat` in the better lane (the real start tosses a coin for it). */
export const fresh = (seed = 1, firstSeat: Seat = "p1"): CarState =>
  startRace(makeRng(seed), firstSeat);

export const send = (state: CarState, seat: Seat, action: CarAction): CarState =>
  core.apply(state, seat, action, { rng: makeRng(0) });

/** The stick in the seat's own frame: x right, y toward the far side of the seat's half. */
export const stick = (state: CarState, seat: Seat, x: number, y: number): CarState =>
  send(state, seat, { type: "steer", x, y });

export const wait = (state: CarState, steps: number, seed = 0): CarState => {
  const ctx = { rng: makeRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** Puts a car somewhere (at rest unless said otherwise). */
export const withCar = (state: CarState, seat: Seat, car: Partial<Car>): CarState => ({
  ...state,
  cars: { ...state.cars, [seat]: { ...state.cars[seat], ...car } },
});

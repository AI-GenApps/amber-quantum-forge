import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { bumperArenaCore as core } from "./index";
import type { BumperAction, BumperState, Cart } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1): BumperState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: makeRng(1) };

export const wait = (state: BumperState, steps: number): BumperState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: BumperState, seat: Seat, action: BumperAction): BumperState =>
  core.apply(state, seat, action, context);

/** A state with one cart placed by hand. */
export const place = (state: BumperState, seat: Seat, cart: Partial<Cart>): BumperState => ({
  ...state,
  carts: { ...state.carts, [seat]: { ...state.carts[seat], ...cart } },
});

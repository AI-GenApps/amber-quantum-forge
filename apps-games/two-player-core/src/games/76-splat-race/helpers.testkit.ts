import type { Seat } from "../../match/seats";
import { core, type SplatAction, type SplatState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): SplatState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const stick = (state: SplatState, seat: Seat, x: number, y: number): SplatState =>
  core.apply(state, seat, { type: "stick", x, y }, context);

export const wait = (state: SplatState, steps: number): SplatState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: SplatState, seat: Seat, action: SplatAction): SplatState =>
  core.apply(state, seat, action, context);

/** Counts the cells of each colour straight from the board, to check the running totals. */
export const countBoard = (state: SplatState): { p1: number; p2: number } => {
  const counts = { p1: 0, p2: 0 };
  for (const owner of state.board) {
    if (owner === 1) counts.p1 += 1;
    else if (owner === 2) counts.p2 += 1;
  }
  return counts;
};

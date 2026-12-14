import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Branch, Side, TimberState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): TimberState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const chop = (state: TimberState, seat: Seat, side: Side): TimberState =>
  core.apply(state, seat, { type: "chop", side }, context);

export const wait = (state: TimberState, steps: number): TimberState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A state whose two trees are the given segments (bottom first, padded with bare segments). */
export const withTree = (segments: readonly Branch[], length = 25): TimberState => {
  const tree = [...segments, ...Array<Branch>(Math.max(0, length - segments.length)).fill("none")];
  const state = fresh();
  return { ...state, trees: { p1: tree, p2: tree } };
};

/** The side that dodges the segment about to drop to head height. */
export const dodge = (state: TimberState, seat: Seat): Side => {
  const danger = state.trees[seat][state.chopped[seat] + 1];
  return danger === "left" ? "right" : "left";
};

/** `seat` chops its whole tree on safe sides, one chop every 4 steps, until the round is decided. */
export const fell = (state: TimberState, seat: Seat): TimberState => {
  let next = state;
  while (core.outcome(next) === null) {
    if (core.isLegal(next, seat, { type: "chop", side: "left" })) {
      next = chop(next, seat, dodge(next, seat));
    }
    next = wait(next, 4);
  }
  return next;
};

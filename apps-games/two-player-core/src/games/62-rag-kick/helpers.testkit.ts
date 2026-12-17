import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { standing } from "./avatar";
import { type Avatar, core, type Mover, type RagAction, type RagState } from "./index";
import { startRound } from "./rules";

/**
 * Test helpers, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

/** A fresh round with the ball drifting toward `firstSeat`'s end (the real start tosses a coin for it). */
export const fresh = (seed = 1, firstSeat: Seat = "p1"): RagState =>
  startRound(makeRng(seed), firstSeat);

export const send = (state: RagState, seat: Seat, action: RagAction): RagState =>
  core.apply(state, seat, action, { rng: makeRng(0) });

export const hop = (state: RagState, seat: Seat, dir: 1 | -1 = 1): RagState =>
  send(state, seat, { type: "hop", dir });

export const wait = (state: RagState, steps: number, seed = 0): RagState => {
  const ctx = { rng: makeRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** Puts the ball somewhere (at rest unless said otherwise). */
export const withBall = (state: RagState, ball: Partial<Mover>): RagState => ({
  ...state,
  ball: { x: 80, y: 35, vx: 0, vy: 0, ...ball },
});

export const withAvatar = (state: RagState, seat: Seat, avatar: Partial<Avatar>): RagState => ({
  ...state,
  avatars: { ...state.avatars, [seat]: { ...state.avatars[seat], ...avatar } },
});

/** Both avatars out of the way of a test ball: seat 1 at the far left, seat 2 at the far right. */
export const clear = (state: RagState): RagState =>
  withAvatar(withAvatar(state, "p1", standing(8)), "p2", standing(152));

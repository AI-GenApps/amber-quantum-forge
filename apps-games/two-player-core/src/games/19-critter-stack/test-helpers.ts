import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { GameCore, InitContext } from "../../match/types";
import { core as critterStackCore } from "./index";
import type { HullId, Piece, StackAction, StackState, StackView } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

type StackCore = GameCore<StackState, StackAction, StackView>;

export const freshState = (
  seed = 1,
  firstSeat: Seat = "p1",
  core: StackCore = critterStackCore,
): StackState => {
  const context: InitContext = {
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  };
  return core.init(context);
};

export const step = (
  state: StackState,
  count = 1,
  core: StackCore = critterStackCore,
): StackState => {
  const rng = makeRng(1);
  let current = state;
  for (let i = 0; i < count; i += 1) current = core.step?.(current, { rng }) ?? current;
  return current;
};

export const input = (
  state: StackState,
  seat: Seat,
  action: StackAction,
  core: StackCore = critterStackCore,
): StackState => core.apply(state, seat, action, { rng: makeRng(1) });

/** Steps until the phase changes to `phase` (or `limit` steps pass). */
export const stepUntil = (
  state: StackState,
  done: (s: StackState) => boolean,
  limit = 2000,
): StackState => {
  let current = state;
  for (let i = 0; i < limit && !done(current); i += 1) current = step(current);
  return current;
};

export const piece = (id: number, hull: HullId, x: number, y: number, angle = 0): Piece => ({
  id,
  hull,
  owner: "p1",
  x,
  y,
  angle,
  vx: 0,
  vy: 0,
  w: 0,
});

/** `count` cubs stacked dead centre on the platform, each resting on the one below. */
export const cubTower = (count: number): Piece[] =>
  Array.from({ length: count }, (_, i) => piece(i, "cub", 60, 94.5 - i * 11));

/** Drops the hovering piece where it hangs and plays the settle out; returns the next turn. */
export const dropAndSettle = (state: StackState): StackState => {
  const dropped = input(state, state.active, { type: "drop" });
  return stepUntil(dropped, (s) => s.phase !== "settle");
};

import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Ball, PoolAction, PoolState } from "./types";

/**
 * Test helpers, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): PoolState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const send = (state: PoolState, seat: Seat, action: PoolAction): PoolState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

export const run = (state: PoolState, count: number, seed = 1): PoolState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < count; i += 1) current = core.step?.(current, { rng }) ?? current;
  return current;
};

/** Steps until the stage is one of `stages` (or `max` steps pass). */
export const runUntil = (
  state: PoolState,
  stages: readonly PoolState["stage"][],
  max = 3000,
  seed = 1,
): PoolState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < max && !stages.includes(current.stage); i += 1) {
    current = core.step?.(current, { rng }) ?? current;
  }
  return current;
};

/**
 * Only the named balls stay on the table, at rest where given; every other ball is potted (set
 * aside). The cue ball is id 0.
 */
export const layout = (
  state: PoolState,
  spots: Readonly<Record<number, { x: number; y: number }>>,
): PoolState => ({
  ...state,
  balls: state.balls.map((ball): Ball => {
    const spot = spots[ball.id];
    return spot
      ? { id: ball.id, x: spot.x, y: spot.y, vx: 0, vy: 0, potted: false }
      : { ...ball, vx: 0, vy: 0, potted: true };
  }),
});

/** A pull in the seat frame that sends the cue ball along (ux, uy) (a screen direction) at a power. */
export const pull = (ux: number, uy: number, power: number): PoolAction => {
  const length = Math.hypot(ux, uy);
  return { type: "aim", dx: (-ux / length) * power * 40, dy: (-uy / length) * power * 40 };
};

/** Aims, releases and rolls the shot out to the end of its result beat (seat to move is `turn`). */
export const shoot = (state: PoolState, action: PoolAction): PoolState => {
  const seat = state.turn;
  const launched = send(send(state, seat, action), seat, { type: "release" });
  return runUntil(launched, ["place", "aim", "over"]);
};

export const ball = (state: PoolState, id: number): Ball => {
  const found = state.balls.find((b) => b.id === id);
  if (!found) throw new Error(`no ball ${id}`);
  return found;
};

import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { CashAction, CashState, Loot, LootKind } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1): CashState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

/** A piece placed by hand in the state frame (seat 1's safe at the bottom). */
export const piece = (
  id: number,
  kind: LootKind,
  x: number,
  y: number,
  rest: Partial<Loot> = {},
): Loot => ({
  id,
  kind,
  x,
  y,
  holder: null,
  lifted: false,
  dropped: false,
  droppedAt: null,
  ...rest,
});

/** A quiet table: the given pieces, and no spawn for a long time so tests see only what they put there. */
export const table = (...loot: Loot[]): CashState => ({
  ...fresh(),
  loot,
  nextId: 100,
  nextSpawn: 100_000,
});

export const act = (state: CashState, seat: Seat, action: CashAction): CashState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

export const down = (state: CashState, seat: Seat, id: number, x: number, y: number): CashState =>
  act(state, seat, { type: "down", id, x, y });
export const move = (state: CashState, seat: Seat, id: number, x: number, y: number): CashState =>
  act(state, seat, { type: "move", id, x, y });
export const up = (state: CashState, seat: Seat, id: number): CashState =>
  act(state, seat, { type: "up", id });

export const wait = (state: CashState, steps: number, seed = 1): CashState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

/** Frame helper for tests: a state-frame point as seat 2 reports it. */
export const mirror = (x: number, y: number): { x: number; y: number } => ({
  x: 360 - x,
  y: 640 - y,
});

/** The piece with this id (throws when it is gone, so a test fails with a clear message). */
export const lootOf = (state: CashState, id: number): Loot => {
  const found = state.loot.find((l) => l.id === id);
  if (!found) throw new Error(`test: no piece ${id}`);
  return found;
};

/** Steps until `done(state)` holds (at most `max` steps) and returns that state; throws if it never does. */
export const until = (state: CashState, done: (s: CashState) => boolean, max = 600): CashState => {
  const rng = makeRng(1);
  let next = state;
  for (let i = 0; i < max && !done(next); i += 1) next = core.step?.(next, { rng }) ?? next;
  if (!done(next)) throw new Error("test: the condition never held");
  return next;
};

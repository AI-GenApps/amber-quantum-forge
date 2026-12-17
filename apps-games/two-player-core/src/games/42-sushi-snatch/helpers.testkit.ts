import type { Seat } from "../../match/seats";
import { core, type Dish, type DishKind, type SushiAction, type SushiState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): SushiState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

export const context = { rng: createRng(0) };

/** Slot 1 is at 30 degrees (seat 1's half) and slot 7 at 210 degrees (seat 2's half) when the ring is at 0. */
export const dish = (id: number, kind: DishKind, half: Seat, age = 0): Dish => ({
  id,
  kind,
  slot: half === "p1" ? 1 : 7,
  age,
});

/** A state with the ring at 0 and exactly these dishes, no new dish for a long while. */
export const table = (dishes: readonly Dish[], seed = 1): SushiState => ({
  ...fresh(seed),
  rotation: 0,
  dishes,
  nextId: 100,
  spawnIn: 10_000,
});

export const tap = (state: SushiState, seat: Seat, id: number | null): SushiState =>
  core.apply(state, seat, { type: "tap", dish: id } satisfies SushiAction, context);

export const wait = (state: SushiState, steps: number, rng = createRng(2)): SushiState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { BarrageState, FireAction, Rocket } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): BarrageState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const FIRE: FireAction = { type: "fire" };

export const play = (state: BarrageState, seat: Seat, action: FireAction = FIRE): BarrageState =>
  core.apply(state, seat, action, { rng: makeRng(9) });

export const wait = (state: BarrageState, steps: number, seed = 9): BarrageState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const rocketAt = (
  id: number,
  seat: Seat,
  x: number,
  y: number,
  vx = 0,
  vy = 0,
  bounced = false,
): Rocket => ({ id, seat, x, y, vx, vy, bounced });

/** A state with the wheels fixed on the centre line (phase 0 at tick 0 is x = 50) and the given rockets. */
export const arena = (rockets: readonly Rocket[] = [], seed = 1): BarrageState => ({
  ...fresh(seed),
  phase: { p1: 0, p2: 0 },
  rockets,
  nextId: rockets.length + 1,
  coin: null,
  coinAt: 1_000_000,
});

import type { Seat } from "../../match/seats";
import { core, type Fly, type Frog, type FrogAction, type FrogState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): FrogState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const send = (state: FrogState, seat: Seat, action: FrogAction): FrogState =>
  core.apply(state, seat, action, context);

export const wait = (state: FrogState, steps: number, seed = 0): FrogState => {
  const ctx = { rng: createRng(seed) };
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, ctx) ?? next;
  return next;
};

/** A still fly at a spot, far from any turn. */
export const flyAt = (x: number, y: number, patch: Partial<Fly> = {}): Fly => ({
  x,
  y,
  vx: 0,
  vy: 0,
  turnIn: 100_000,
  respawn: 0,
  ...patch,
});

export const withFly = (state: FrogState, fly: Fly): FrogState => ({ ...state, fly });

export const withFrog = (state: FrogState, seat: Seat, patch: Partial<Frog>): FrogState => ({
  ...state,
  frogs: { ...state.frogs, [seat]: { ...state.frogs[seat], ...patch } },
});

import type { Seat } from "../../match/seats";
import { core, type SpikeState } from "./index";
import type { Bird, FlapAction, Wave } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): SpikeState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const wait = (state: SpikeState, steps: number): SpikeState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

export const send = (state: SpikeState, seat: Seat, action: FlapAction): SpikeState =>
  core.apply(state, seat, action, context);

export const flap = (state: SpikeState, seat: Seat): SpikeState =>
  send(state, seat, { type: "flap" });

/** A state with no waves, so only the base strips are there. */
export const calm = (state: SpikeState = fresh()): SpikeState => ({ ...state, waves: [] });

export const withWaves = (state: SpikeState, waves: readonly Wave[]): SpikeState => ({
  ...state,
  waves,
});

export const withBird = (state: SpikeState, seat: Seat, patch: Partial<Bird>): SpikeState => ({
  ...state,
  birds: { ...state.birds, [seat]: { ...state.birds[seat], ...patch } },
});

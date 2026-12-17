import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Hazard, Runner, StampedeState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): StampedeState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const jump = (state: StampedeState, seat: Seat): StampedeState =>
  core.apply(state, seat, { type: "jump" }, context);

export const wait = (state: StampedeState, steps: number): StampedeState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

/** A state that has exactly the given hazards ahead (the generator makes no more for a long while). */
export const withHazards = (
  hazards: readonly Hazard[],
  patch: Partial<StampedeState> = {},
): StampedeState => ({
  ...fresh(),
  hazards,
  nextId: 1000,
  nextArrive: 1_000_000,
  ...patch,
});

export const hazard = (patch: Partial<Hazard> = {}): Hazard => ({
  id: 0,
  side: "left",
  kind: "boulder",
  arrive: 100,
  speed: 240,
  ...patch,
});

export const runnerWith = (patch: Partial<Runner> = {}): Runner => ({
  jumpAt: null,
  alive: true,
  cleared: 0,
  ...patch,
});

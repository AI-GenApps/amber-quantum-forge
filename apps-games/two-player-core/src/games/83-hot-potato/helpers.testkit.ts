import type { Seat } from "../../match/seats";
import { core, type Meter, type PotatoState } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): PotatoState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const context = { rng: createRng(0) };

/** Period 84, zone 0.4 to 0.66: phase 21 (marker in the middle of the bar) is a good throw. */
export const meterAt = (phase: number, extra: Partial<Meter> = {}): Meter => ({
  period: 84,
  phase,
  zoneStart: 0.4,
  zoneWidth: 0.26,
  ...extra,
});

/** A state where `holder` holds the potato with a given meter and a long fuse. */
export const holding = (
  holder: Seat,
  meter: Meter,
  extra: Partial<PotatoState> = {},
): PotatoState => ({
  ...fresh(),
  holder,
  meter,
  fuse: 5000,
  ...extra,
});

export const toss = (state: PotatoState, seat: Seat): PotatoState =>
  core.apply(state, seat, { type: "throw" }, context);

export const wait = (state: PotatoState, steps: number, rng = createRng(2)): PotatoState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

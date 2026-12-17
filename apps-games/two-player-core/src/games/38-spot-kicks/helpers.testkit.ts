import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { SpotAction, SpotState, Zone } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): SpotState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const submit = (state: SpotState, seat: Seat, action: SpotAction): SpotState =>
  core.apply(state, seat, action, context);

export const wait = (state: SpotState, steps: number): SpotState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** Plays one whole kick: the kicker locks `kick`, the keeper `dive`, then the beats run out. */
export const playKick = (state: SpotState, kick: Zone, dive: Zone): SpotState => {
  const kicker = core.view(state, "p1").kicker;
  const keeper: Seat = kicker === "p1" ? "p2" : "p1";
  let next = submit(state, kicker, { type: "kick", zone: kick });
  next = submit(next, keeper, { type: "dive", zone: dive });
  return wait(next, 72 + 48);
};

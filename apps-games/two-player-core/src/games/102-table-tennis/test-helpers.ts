import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { InitContext } from "../../match/types";
import { PAUSE_STEPS } from "./constants";
import { core as tableTennisCore } from "./index";
import type { Ball, TennisAction, TennisState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const freshState = (seed = 1, firstSeat: Seat = "p1"): TennisState => {
  const context: InitContext = {
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  };
  return tableTennisCore.init(context);
};

export const step = (state: TennisState, count = 1, seed = 1): TennisState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < count; i += 1) {
    current = tableTennisCore.step?.(current, { rng }) ?? current;
  }
  return current;
};

export const input = (state: TennisState, seat: Seat, action: TennisAction): TennisState =>
  tableTennisCore.apply(state, seat, action, { rng: makeRng(1) });

/** A rally already under way: pause over, the given ball in play, nobody locked out. */
export const rally = (ball: Partial<Ball>, patch: Partial<TennisState> = {}): TennisState => ({
  ...freshState(),
  phase: "rally",
  pauseLeft: 0,
  ball: { x: 50, y: 100, vx: 0, vy: 0, spin: 0, ...ball },
  lastHitter: "p1",
  ...patch,
});

/** Serves from a fresh state: steps through the opening pause. */
export const served = (seed = 1, firstSeat: Seat = "p1"): TennisState =>
  step(freshState(seed, firstSeat), PAUSE_STEPS, seed);

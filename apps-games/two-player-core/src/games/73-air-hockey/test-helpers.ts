import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { InitContext } from "../../match/types";
import { core as airHockeyCore } from "./index";
import type { HockeyAction, HockeyState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const freshState = (seed = 1, firstSeat: Seat = "p1"): HockeyState => {
  const context: InitContext = {
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  };
  return airHockeyCore.init(context);
};

/** A state with the puck placed by hand. */
export const withPuck = (state: HockeyState, puck: Partial<HockeyState["puck"]>): HockeyState => ({
  ...state,
  puck: { ...state.puck, ...puck },
});

export const step = (state: HockeyState, count = 1, seed = 1): HockeyState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < count; i += 1) {
    current = airHockeyCore.step?.(current, { rng }) ?? current;
  }
  return current;
};

export const input = (state: HockeyState, seat: Seat, action: HockeyAction): HockeyState =>
  airHockeyCore.apply(state, seat, action, { rng: makeRng(1) });

/** A puck that sits still, so a test looks at one thing at a time. */
export const resting = (x: number, y: number) => ({ x, y, vx: 0, vy: 0 });

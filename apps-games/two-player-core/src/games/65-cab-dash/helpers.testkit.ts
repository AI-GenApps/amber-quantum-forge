import type { Seat } from "../../match/seats";
import type { startCab } from "./cab";
import { type CabAction, type CabState, core, type SwipeDir, type TrafficRow } from "./index";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): CabState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const send = (state: CabState, seat: Seat, action: CabAction): CabState =>
  core.apply(state, seat, action, context);

export const swipe = (state: CabState, seat: Seat, dir: SwipeDir): CabState =>
  send(state, seat, { type: "swipe", seat, dir });

export const wait = (state: CabState, steps: number): CabState => {
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, context) ?? next;
  return next;
};

/** A state with hand-made traffic: no random cars in the way of a scripted test. */
export const withRows = (state: CabState, rows: readonly TrafficRow[]): CabState => ({
  ...state,
  rows,
});

/** A state with a cab put where a test wants it. */
export const withCab = (
  state: CabState,
  seat: Seat,
  patch: Partial<ReturnType<typeof startCab>>,
): CabState => ({
  ...state,
  cabs: { ...state.cabs, [seat]: { ...state.cabs[seat], ...patch } },
});

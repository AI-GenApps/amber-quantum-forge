import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Cannonball, ShieldAction, ShieldState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): ShieldState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const act = (state: ShieldState, seat: Seat, action: ShieldAction): ShieldState =>
  core.apply(state, seat, action, context);

/** Steps the round `steps` times, or until it is over. */
export const wait = (state: ShieldState, steps: number): ShieldState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

/** No cannon fires for a very long time, so a test controls every ball. */
export const quiet = (state: ShieldState): ShieldState => ({
  ...state,
  boats: {
    p1: { ...state.boats.p1, fireAt: 1_000_000 },
    p2: { ...state.boats.p2, fireAt: 1_000_000 },
  },
});

export const ball = (
  parts: Partial<Cannonball> & Pick<Cannonball, "shooter" | "x" | "y">,
): Cannonball => ({
  id: 99,
  vx: 0,
  vy: parts.shooter === "p2" ? 60 : -60,
  targetX: parts.x,
  ...parts,
});

export const withBalls = (state: ShieldState, balls: Cannonball[]): ShieldState => ({
  ...quiet(state),
  balls,
});

import type { Seat } from "../../match/seats";
import { SOLDIERS } from "./constants";
import { core as castleSmashCore } from "./index";
import { initialState } from "./rules";
import { stepLength } from "./soldiers";
import type { CastleState, Soldier } from "./types";

/**
 * Test fixtures: a round state to start from. Lives next to the tests; the runtime core does not
 * import it. The kit is loaded dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number) => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): CastleState =>
  initialState({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const soldier = (
  id: number,
  type: Soldier["type"],
  dist: number,
  hp: number = SOLDIERS[type].hp,
): Soldier => ({ id, type, dist, hp, wobble: 0 });

/** The state with a lane replaced by the given soldiers. */
export const withLane = (
  state: CastleState,
  seat: Seat,
  lane: readonly Soldier[],
): CastleState => ({
  ...state,
  lanes: { ...state.lanes, [seat]: lane },
});

export const withPoints = (state: CastleState, p1: number, p2: number): CastleState => ({
  ...state,
  points: { p1, p2 },
});

/** A state with no more soldiers to come, so a test controls every soldier. */
export const quiet = (state: CastleState): CastleState => ({
  ...state,
  nextSpawn: state.schedule.length,
});

/** Runs `n` fixed steps. */
export const run = (state: CastleState, n: number): CastleState => {
  let next = state;
  for (let i = 0; i < n; i += 1)
    next = castleSmashCore.step?.(next, { rng: makeRng(1) }) as CastleState;
  return next;
};

/** A soldier placed so that it stands at `at` after `n` steps from step 0. */
export const arriving = (
  id: number,
  type: Soldier["type"],
  at: number,
  n: number,
  hp?: number,
): Soldier => {
  let walked = 0;
  for (let k = 1; k <= n; k += 1) walked += stepLength(type, k);
  return soldier(id, type, at + walked, hp);
};

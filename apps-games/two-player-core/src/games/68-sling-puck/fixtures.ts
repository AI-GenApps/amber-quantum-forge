import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { slingPuckCore as core } from "./index";
import type { Puck, SlingAction, SlingState } from "./types";

/**
 * Test fixtures, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): SlingState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const run = (state: SlingState, count: number, seed = 1): SlingState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < count; i += 1) current = core.step?.(current, { rng }) ?? current;
  return current;
};

export const send = (state: SlingState, seat: Seat, action: SlingAction): SlingState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

/** Puts pucks where a test wants them, at rest. Ids not named stay where they are. */
export const place = (
  state: SlingState,
  spots: Readonly<Record<number, { x: number; y: number }>>,
): SlingState => ({
  ...state,
  pucks: state.pucks.map((p): Puck => {
    const spot = spots[p.id];
    return spot ? { ...p, x: spot.x, y: spot.y, vx: 0, vy: 0 } : p;
  }),
});

/** Every puck to its own start corner, out of the way of a test shot up the middle. */
export const parked = (state: SlingState): SlingState =>
  place(state, {
    0: { x: 12, y: 160 },
    1: { x: 88, y: 160 },
    2: { x: 12, y: 130 },
    3: { x: 88, y: 130 },
    4: { x: 88, y: 10 },
    5: { x: 12, y: 10 },
    6: { x: 88, y: 40 },
    7: { x: 12, y: 40 },
  });

/** A pull straight back (down in the seat's frame): the puck flies straight up the middle. */
export const pullBack = (puck: number, length: number): SlingAction => ({
  type: "aim",
  puck,
  dx: 0,
  dy: length,
});

/** Aims, releases and plays the slide and the result beat out. */
export const flick = (state: SlingState, action: SlingAction): SlingState => {
  const seat = state.turn;
  const aimed = send(state, seat, action);
  let current = send(aimed, seat, { type: "release" });
  for (let i = 0; i < 700 && current.stage !== "aim" && current.stage !== "over"; i += 1) {
    current = run(current, 1);
  }
  return current;
};

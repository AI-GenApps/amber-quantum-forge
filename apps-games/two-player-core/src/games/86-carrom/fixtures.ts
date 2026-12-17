import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { BEAT_TICKS } from "./constants";
import { core } from "./index";
import { finishStrike } from "./strike";
import type { CarromAction, CarromState, Piece } from "./types";

/**
 * Test fixtures, next to the tests; the runtime core does not import them. The kit is loaded
 * dynamically because core sources may take only types from it.
 */
const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const startState = (seed = 1, firstSeat: Seat = "p1"): CarromState =>
  core.init({
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  });

export const run = (state: CarromState, count: number, seed = 1): CarromState => {
  const rng = makeRng(seed);
  let current = state;
  for (let i = 0; i < count; i += 1) current = core.step?.(current, { rng }) ?? current;
  return current;
};

export const send = (state: CarromState, seat: Seat, action: CarromAction): CarromState =>
  core.apply(state, seat, action, { rng: makeRng(1) });

/** An empty board with only the pieces a test names, at rest; every other piece is in a pocket. */
export const only = (
  state: CarromState,
  spots: Readonly<Record<number, { x: number; y: number }>>,
): CarromState => ({
  ...state,
  pieces: state.pieces.map((p): Piece => {
    const spot = spots[p.id];
    return spot
      ? { ...p, x: spot.x, y: spot.y, vx: 0, vy: 0, down: false }
      : { ...p, x: 0, y: 0, vx: 0, vy: 0, down: true };
  }),
});

/** Marks pieces as down without touching the others. */
export const downed = (state: CarromState, ids: readonly number[]): CarromState => ({
  ...state,
  pieces: state.pieces.map((p) => (ids.includes(p.id) ? { ...p, down: true } : p)),
});

/** Places a piece, at rest, back on the board. */
export const place = (state: CarromState, id: number, x: number, y: number): CarromState => ({
  ...state,
  pieces: state.pieces.map((p) => (p.id === id ? { ...p, x, y, vx: 0, vy: 0, down: false } : p)),
});

/** Slides, pulls and lets go, then plays the roll and the result beat out. */
export const strike = (
  state: CarromState,
  action: { dx: number; dy: number },
  slide = 0.5,
): CarromState => {
  const seat = state.turn;
  const slid = send(state, seat, { type: "slide", x: slide });
  const aimed = send(slid, seat, { type: "aim", ...action });
  let current = send(aimed, seat, { type: "release" });
  for (let i = 0; i < 1500 && (current.stage === "roll" || current.stage === "beat"); i += 1) {
    current = run(current, 1);
  }
  return current;
};

export const idsOf = (state: CarromState, owner: Seat): number[] =>
  state.pieces.filter((p) => p.owner === owner).map((p) => p.id);

/** The position after a strike in which `ids` went down (and maybe the striker), judged by the rules. */
export const judged = (
  state: CarromState,
  ids: readonly number[],
  strikerDown = false,
): CarromState =>
  finishStrike({
    ...state,
    stage: "roll",
    striker: null,
    pieces: state.pieces.map((p) => (ids.includes(p.id) ? { ...p, down: true } : p)),
    potted: ids,
    strikerDown,
  });

/** Runs the result beat out so the next turn is set up. */
export const afterBeat = (state: CarromState): CarromState => run(state, BEAT_TICKS);

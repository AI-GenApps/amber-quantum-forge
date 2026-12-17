import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { FlickAction, FlickState, Layout, Piece } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1, firstSeat: Seat = "p1"): FlickState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

const context = { rng: createRng(0) };

export const act = (state: FlickState, seat: Seat, action: FlickAction): FlickState =>
  core.apply(state, seat, action, context);

export const step = (state: FlickState, steps = 1): FlickState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

/** Steps until the phase is `phase` (or the round is over). */
export const until = (state: FlickState, phase: FlickState["phase"], limit = 2000): FlickState => {
  let next = state;
  for (let i = 0; i < limit && next.phase !== phase && next.phase !== "over"; i += 1) {
    next = step(next);
  }
  return next;
};

export const piece = (x: number, y: number, vx = 0, vy = 0): Piece => ({ x, y, vx, vy });

export const withLayout = (state: FlickState, layout: Partial<Layout>): FlickState => ({
  ...state,
  layout: { ...state.layout, ...layout },
});

/** An empty-ish pitch: every disc parked near its own goal line, off the middle; the ball on the spot. */
export const parked = (state: FlickState): FlickState =>
  withLayout(state, {
    low: [piece(20, 170), piece(35, 175), piece(65, 175), piece(80, 170), piece(92, 150)],
    high: [piece(80, 10), piece(65, 5), piece(35, 5), piece(20, 10), piece(8, 30)],
    ball: piece(50, 90),
  });

/** Aim disc `disc` of the seat to move with a pull `(dx, dy)` and release. */
export const flick = (state: FlickState, disc: number, dx: number, dy: number): FlickState => {
  const seat = state.turn;
  return act(act(state, seat, { type: "aim", disc, dx, dy }), seat, { type: "release" });
};

import type { Seat } from "../../match/seats";
import { BROKEN, COLS, TILE, TILE_COUNT, WHOLE } from "./constants";
import { core } from "./index";
import type { IceAction, IceState, Skater } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (seed = 1): IceState =>
  core.init({
    seed,
    options: {},
    rng: createRng(seed),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

const context = { rng: createRng(0) };

export const act = (state: IceState, seat: Seat, action: IceAction): IceState =>
  core.apply(state, seat, action, context);

/** Steps the round `steps` times, or until it is over. */
export const wait = (state: IceState, steps: number): IceState => {
  let next = state;
  for (let i = 0; i < steps && core.outcome(next) === null; i += 1) {
    next = core.step?.(next, context) ?? next;
  }
  return next;
};

/** World-frame centre of tile (col, row). */
export const centre = (col: number, row: number): { x: number; y: number } => ({
  x: (col + 0.5) * TILE,
  y: (row + 0.5) * TILE,
});

export const place = (state: IceState, seat: Seat, x: number, y: number): IceState => ({
  ...state,
  skaters: {
    ...state.skaters,
    [seat]: { ...state.skaters[seat], x, y, vx: 0, vy: 0, tvx: 0, tvy: 0 } satisfies Skater,
  },
});

export const placeOn = (state: IceState, seat: Seat, col: number, row: number): IceState => {
  const spot = centre(col, row);
  return place(state, seat, spot.x, spot.y);
};

/** A floor where every tile is whole except the listed (index, value) pairs. */
export const withTiles = (state: IceState, set: Record<number, number>): IceState => ({
  ...state,
  tiles: Array.from({ length: TILE_COUNT }, (_, i) => set[i] ?? WHOLE),
});

export const indexOf = (col: number, row: number): number => row * COLS + col;

export { BROKEN, WHOLE };

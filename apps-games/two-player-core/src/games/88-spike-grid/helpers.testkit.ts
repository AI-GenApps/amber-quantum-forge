import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import { core } from "./index";
import type { Dir, Hopper, Line, SpikeState, Tile, Wave } from "./types";
import { reachOf } from "./waves";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const fresh = (seed = 1, firstSeat: Seat = "p1"): SpikeState =>
  core.init({ seed, options: {}, rng: makeRng(seed), firstSeat, mode: "friend", level: null });

export const wait = (state: SpikeState, steps: number, seed = 9): SpikeState => {
  const rng = makeRng(seed);
  let next = state;
  for (let i = 0; i < steps; i += 1) next = core.step?.(next, { rng }) ?? next;
  return next;
};

export const hop = (state: SpikeState, seat: Seat, dir: Dir): SpikeState =>
  core.apply(state, seat, { type: "hop", dir }, { rng: makeRng(1) });

export const standing = (col: number, row: number): Hopper => ({
  col,
  row,
  hop: null,
  queued: null,
});

/** A floor with the stones and hoppers placed by hand and no wave due for a long time. */
export const floor = (
  stones: readonly Tile[],
  p1: Tile = { col: 1, row: 3 },
  p2: Tile = { col: 2, row: 0 },
  patch: Partial<SpikeState> = {},
): SpikeState => ({
  ...fresh(),
  stones,
  hoppers: { p1: standing(p1.col, p1.row), p2: standing(p2.col, p2.row) },
  nextWaveAt: 1_000_000,
  ...patch,
});

/** A wave that began at `start` on the given lines, shielded by the state's stones. */
export const waveOn = (
  state: SpikeState,
  lines: readonly Line[],
  start = 0,
  telegraph = 60,
  id = 1,
): Wave => ({
  id,
  start,
  telegraph,
  lines,
  reach: lines.map((line) => reachOf(line, state.stones)),
});

export const row = (index: number, from: "start" | "end" = "start"): Line => ({
  axis: "row",
  index,
  from,
});
export const col = (index: number, from: "start" | "end" = "start"): Line => ({
  axis: "col",
  index,
  from,
});

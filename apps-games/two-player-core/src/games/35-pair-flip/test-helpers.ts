import type { Rng } from "@web-games/kit";
import type { Seat } from "../../match/seats";
import type { InitContext } from "../../match/types";
import { core as pairFlipCore } from "./index";
import type { PairFlipState } from "./types";

const { createRng } = await import("@web-games/kit");

export const makeRng = (seed: number): Rng => createRng(seed);

export const freshState = (seed = 1, firstSeat: Seat = "p1"): PairFlipState => {
  const context: InitContext = {
    seed,
    options: {},
    rng: makeRng(seed),
    firstSeat,
    mode: "friend",
    level: null,
  };
  return pairFlipCore.init(context);
};

/** Layout 0,0,1,1,2,2,... so pair k sits at positions 2k and 2k+1. */
export const orderedState = (firstSeat: Seat = "p1"): PairFlipState => ({
  ...freshState(1, firstSeat),
  layout: Array.from({ length: 20 }, (_, pos) => Math.floor(pos / 2)),
});

export const play = (state: PairFlipState, seat: Seat, ...positions: number[]): PairFlipState =>
  positions.reduce(
    (current, flip) => pairFlipCore.apply(current, seat, { flip }, { rng: makeRng(1) }),
    state,
  );

/** Flips each position for whichever seat is to move. */
export const playAuto = (state: PairFlipState, ...positions: number[]): PairFlipState =>
  positions.reduce(
    (current, flip) => pairFlipCore.apply(current, current.turn, { flip }, { rng: makeRng(1) }),
    state,
  );

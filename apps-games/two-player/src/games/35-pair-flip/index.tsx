import { pairFlipCore } from "@web-games/two-player-core/games/35-pair-flip";
import { defineGame } from "../../catalog";
import { PairFlipSeat } from "./PairFlipSeat";

/** Pair Flip, ready for the catalog: the pure core and the seat view. */
export const game = defineGame({ core: pairFlipCore, Seat: PairFlipSeat });

export { PairFlipSeat } from "./PairFlipSeat";
export default game;

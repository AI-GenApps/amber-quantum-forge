import { wobbleStackCore } from "@web-games/two-player-core/games/99-wobble-stack";
import { defineGame } from "../../catalog";
import { WobbleSeat } from "./WobbleSeat";

/** Wobble Stack, ready for the catalog: the shared stack core with its own piece order, and the blob skin. */
export const game = defineGame({ core: wobbleStackCore, Seat: WobbleSeat });

export { WobbleSeat } from "./WobbleSeat";
export default game;

import { blockHopCore } from "@web-games/two-player-core/games/61-block-hop";
import { defineGame } from "../../catalog";
import { HopSeat } from "./HopSeat";

/** Game 61, Block Hop: the core plus its split-screen seat view. */
export const game = defineGame({ core: blockHopCore, Seat: HopSeat });
export { HopSeat as Seat };
export default game;

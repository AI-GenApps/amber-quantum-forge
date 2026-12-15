import { pool8Core } from "@web-games/two-player-core/games/36-pool-8";
import { defineGame } from "../../catalog";
import { PoolSeat } from "./PoolSeat";

/**
 * Game 36, Pool 8: the pure core and its split-screen seat view. The core turns the table half a
 * turn for the top seat, so every seat draws the whole table upright with its own rack side at
 * the bottom; the table is drawn per seat because the two copies differ in whose balls are whose.
 */
export const game = defineGame({ core: pool8Core, Seat: PoolSeat });

export { PoolSeat as Seat };
export default game;

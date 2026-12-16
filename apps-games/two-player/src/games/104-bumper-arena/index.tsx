import { bumperArenaCore } from "@web-games/two-player-core/games/104-bumper-arena";
import { defineGame } from "../../catalog";
import { BumperSeat } from "./BumperSeat";

/**
 * Game 104, Bumper Arena: the pure core and its split-screen seat view. The core turns the world
 * half a turn for the top seat, so every seat draws the whole deck upright with its own cart at
 * the bottom; the deck and the water are drawn per seat instead of in a shared Table layer (a
 * Table sits under the seats' opaque backgrounds).
 */
export const game = defineGame({ core: bumperArenaCore, Seat: BumperSeat });

export { BumperSeat as Seat };
export default game;

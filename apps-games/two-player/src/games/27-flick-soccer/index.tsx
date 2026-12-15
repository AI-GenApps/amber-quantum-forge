import { core } from "@web-games/two-player-core/games/27-flick-soccer";
import { defineGame } from "../../catalog";
import { FlickSeat } from "./FlickSeat";

/**
 * Game 27, Flick Soccer: the pure core and its split-screen seat view. The core hands each seat
 * the pitch turned so its own goal is at the bottom, so every seat draws the whole pitch upright;
 * the pitch is drawn per seat rather than in a shared Table layer (a Table sits under the seats'
 * opaque backgrounds).
 */
export const game = defineGame({ core, Seat: FlickSeat });

export { FlickSeat as Seat };
export default game;

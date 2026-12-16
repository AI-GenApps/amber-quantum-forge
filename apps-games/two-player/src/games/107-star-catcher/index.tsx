import { starCatcherCore } from "@web-games/two-player-core/games/107-star-catcher";
import { defineGame } from "../../catalog";
import { StarSeat } from "./StarSeat";

/**
 * Game 107, Star Catcher: the pure core and its split-screen seat view. The core turns the field
 * half a turn for the top seat, so every seat draws the whole field upright with its own comet
 * starting at the bottom; the dark star field is drawn per seat instead of in a shared Table layer
 * (a Table sits under the seats' opaque backgrounds).
 */
export const game = defineGame({ core: starCatcherCore, Seat: StarSeat });

export { StarSeat as Seat };
export default game;

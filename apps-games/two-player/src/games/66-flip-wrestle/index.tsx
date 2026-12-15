import { core } from "@web-games/two-player-core/games/66-flip-wrestle";
import { defineGame } from "../../catalog";
import { FlipSeat } from "./FlipSeat";

/**
 * Game 66, Flip Wrestle: the pure core and its split-screen seat view. The core hands each seat
 * the mat turned so it stands on the left facing right (the wind turned with it), so every seat
 * draws the same side-on picture; the mat is drawn per seat rather than in a shared Table layer
 * (a Table sits under the seats' opaque backgrounds). The whole half is the hop button.
 */
export const game = defineGame({ core, Seat: FlipSeat });

export { FlipSeat as Seat };
export default game;

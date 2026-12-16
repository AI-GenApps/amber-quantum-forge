import { bagTossCore } from "@web-games/two-player-core/games/60-bag-toss";
import { defineGame } from "../../catalog";
import { BagSeat } from "./BagSeat";

/**
 * Game 60, Bag Toss: the pure core and the split-screen seat view. The board is one shared board,
 * drawn in each seat's region from that seat's end. A Table layer would sit under the seats'
 * opaque backgrounds, and each player reads the board best from their own end.
 */
export const game = defineGame({ core: bagTossCore, Seat: BagSeat });

export { BagSeat as Seat };
export default game;

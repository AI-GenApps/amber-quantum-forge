import { copAndRobberCore } from "@web-games/two-player-core/games/48-cop-and-robber";
import { defineGame } from "../../catalog";
import { ChaseSeat } from "./ChaseSeat";

/**
 * Game 48, Cop and Robber: the pure core and its split-screen seat view. The core turns the room
 * half a turn for the top seat, so every seat draws the whole room upright; the room is drawn per
 * seat instead of in a shared Table layer (a Table sits under the seats' opaque backgrounds).
 */
export const game = defineGame({ core: copAndRobberCore, Seat: ChaseSeat });

export { ChaseSeat as Seat };
export default game;

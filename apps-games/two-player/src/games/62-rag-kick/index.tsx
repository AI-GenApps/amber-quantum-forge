import { ragKickCore } from "@web-games/two-player-core/games/62-rag-kick";
import { defineGame } from "../../catalog";
import { RagSeat } from "./RagSeat";

/**
 * Game 62, Rag Kick: the pure core and its split-screen seat view. The core mirrors the field for
 * the top seat so each seat plays toward +x; every seat draws its own side view quarter-turned
 * (the field runs up the screen, the ground is the left edge) with its own end at the bottom.
 */
export const game = defineGame({ core: ragKickCore, Seat: RagSeat });

export { RagSeat as Seat };
export default game;

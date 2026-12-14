import { quickShotCore } from "@web-games/two-player-core/games/20-quick-shot";
import { defineGame } from "../../catalog";
import { QuickSeat } from "./QuickSeat";

/** Game 20, Quick Shot: the pure core and the split-screen seat view (one target range per seat). */
export const game = defineGame({ core: quickShotCore, Seat: QuickSeat });

export { QuickSeat as Seat };
export default game;

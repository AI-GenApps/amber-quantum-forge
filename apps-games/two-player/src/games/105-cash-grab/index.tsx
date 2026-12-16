import { cashGrabCore } from "@web-games/two-player-core/games/105-cash-grab";
import { defineGame } from "../../catalog";
import { CashSeat } from "./CashSeat";

/** Game 105, Cash Grab: the pure core and the split-screen seat view. */
export const game = defineGame({ core: cashGrabCore, Seat: CashSeat });

export { CashSeat as Seat } from "./CashSeat";
export default game;

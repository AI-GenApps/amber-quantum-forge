import { cupTossCore } from "@web-games/two-player-core/games/11-cup-toss";
import { defineGame } from "../../catalog";
import { CupSeat } from "./CupSeat";

/** Game 11, Cup Toss: the pure core and the split-screen seat view (each seat's own table and cups). */
export const game = defineGame({ core: cupTossCore, Seat: CupSeat });

export { CupSeat as Seat };
export default game;

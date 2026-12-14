import { quickMathCore } from "@web-games/two-player-core/games/56-quick-math";
import { defineGame } from "../../catalog";
import { QuickSeat } from "./QuickSeat";

/** Game 56, Quick Math: the core plus its split-screen seat view. */
export const game = defineGame({ core: quickMathCore, Seat: QuickSeat });
export { QuickSeat as Seat };
export default game;

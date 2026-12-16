import { reversiCore } from "@web-games/two-player-core/games/90-reversi";
import { defineGame } from "../../catalog";
import { ReversiSeat } from "./ReversiSeat";

/** Game 90, Reversi: the core plus its split-screen seat view. */
export const game = defineGame({ core: reversiCore, Seat: ReversiSeat });
export { ReversiSeat as Seat };
export default game;

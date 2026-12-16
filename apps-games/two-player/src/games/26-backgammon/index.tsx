import { backgammonCore } from "@web-games/two-player-core/games/26-backgammon";
import { defineGame } from "../../catalog";
import { BackgammonSeat } from "./BackgammonSeat";

/** Game 26, Backgammon: the dice-and-board core plus its split-screen seat view. */
export const game = defineGame({ core: backgammonCore, Seat: BackgammonSeat });
export { BackgammonSeat as Seat };
export default game;

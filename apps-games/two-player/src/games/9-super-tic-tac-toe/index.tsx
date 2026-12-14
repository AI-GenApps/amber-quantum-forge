import { core } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { defineGame } from "../../catalog";
import { SuperSeat } from "./SuperSeat";

/** Super Tic Tac Toe: win three small boards in a row; each mark sends the rival to a board. */
export const game = defineGame({ core, Seat: SuperSeat });
export { SuperSeat as Seat };
export default game;

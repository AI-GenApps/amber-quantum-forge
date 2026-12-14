import { core } from "@web-games/two-player-core/games/92-shut-the-box";
import { defineGame } from "../../catalog";
import { ShutSeat } from "./ShutSeat";

/** Shut the Box: roll two dice, shut tiles that add up to the roll, lowest open sum wins. */
export const game = defineGame({ core, Seat: ShutSeat });
export { ShutSeat } from "./ShutSeat";
export default game;

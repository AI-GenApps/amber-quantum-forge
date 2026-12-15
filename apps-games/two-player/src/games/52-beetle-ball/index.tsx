import { beetleBallCore } from "@web-games/two-player-core/games/52-beetle-ball";
import { defineGame } from "../../catalog";
import { BeetleSeat } from "./BeetleSeat";

/**
 * Game 52, Beetle Ball: the core plus its split-screen seat view. Each seat draws the whole arena
 * upright with its own base at the bottom; the shell turns the top seat's copy half a turn.
 */
export const game = defineGame({ core: beetleBallCore, Seat: BeetleSeat });
export { BeetleSeat as Seat };
export default game;

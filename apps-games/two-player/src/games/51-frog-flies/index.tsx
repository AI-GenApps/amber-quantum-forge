import { frogFliesCore } from "@web-games/two-player-core/games/51-frog-flies";
import { defineGame } from "../../catalog";
import { FrogSeat } from "./FrogSeat";

/**
 * Game 51, Frog Flies: the core plus its split-screen seat view. Each seat draws the whole meadow
 * upright with its own frog at the bottom; the shell turns the top seat's copy half a turn.
 */
export const game = defineGame({ core: frogFliesCore, Seat: FrogSeat });
export { FrogSeat as Seat };
export default game;

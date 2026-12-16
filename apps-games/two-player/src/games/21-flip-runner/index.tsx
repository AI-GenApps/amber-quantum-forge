import { flipRunnerCore } from "@web-games/two-player-core/games/21-flip-runner";
import { defineGame } from "../../catalog";
import { FlipSeat } from "./FlipSeat";

/** Game 21, Flip Runner: the core plus its split-screen seat view (one corridor per seat). */
export const game = defineGame({ core: flipRunnerCore, Seat: FlipSeat });
export { FlipSeat as Seat };
export default game;

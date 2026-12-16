import { reelRaceCore } from "@web-games/two-player-core/games/77-reel-race";
import { defineGame } from "../../catalog";
import { ReelSeat } from "./ReelSeat";

/** Game 77, Reel Race: the core plus its split-screen seat view. */
export const game = defineGame({ core: reelRaceCore, Seat: ReelSeat });
export { ReelSeat as Seat };
export default game;

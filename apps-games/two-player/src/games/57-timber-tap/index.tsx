import { timberTapCore } from "@web-games/two-player-core/games/57-timber-tap";
import { defineGame } from "../../catalog";
import { TimberSeat } from "./TimberSeat";

/** Game 57, Timber Tap: the core plus its split-screen seat view. */
export const game = defineGame({ core: timberTapCore, Seat: TimberSeat });
export { TimberSeat as Seat };
export default game;

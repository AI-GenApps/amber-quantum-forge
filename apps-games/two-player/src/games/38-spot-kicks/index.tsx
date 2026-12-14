import { spotKicksCore } from "@web-games/two-player-core/games/38-spot-kicks";
import { defineGame } from "../../catalog";
import { SpotSeat } from "./SpotSeat";

/** Game 38, Spot Kicks: the pure core and the split-screen seat view (a goal and a swipe per seat). */
export const game = defineGame({ core: spotKicksCore, Seat: SpotSeat });

export { SpotSeat as Seat };
export default game;

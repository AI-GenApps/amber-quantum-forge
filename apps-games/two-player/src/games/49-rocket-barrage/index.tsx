import { rocketBarrageCore } from "@web-games/two-player-core/games/49-rocket-barrage";
import { defineGame } from "../../catalog";
import { RocketSeat } from "./RocketSeat";

/** Game 49, Rocket Barrage: the pure core and the split-screen seat view (the field turned so each launcher is at its own bottom). */
export const game = defineGame({ core: rocketBarrageCore, Seat: RocketSeat });

export { RocketSeat as Seat };
export default game;

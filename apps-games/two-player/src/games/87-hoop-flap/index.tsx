import { hoopFlapCore } from "@web-games/two-player-core/games/87-hoop-flap";
import { defineGame } from "../../catalog";
import { HoopSeat } from "./HoopSeat";

/** Game 87, Hoop Flap: the core plus its split-screen seat view. */
export const game = defineGame({ core: hoopFlapCore, Seat: HoopSeat });
export { HoopSeat as Seat };
export default game;

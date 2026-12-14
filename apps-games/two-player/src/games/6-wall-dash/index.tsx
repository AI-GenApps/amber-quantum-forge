import { wallDashCore } from "@web-games/two-player-core/games/6-wall-dash";
import { defineGame } from "../../catalog";
import { WallSeat } from "./WallSeat";

/** Game 6, Wall Dash: the core plus its split-screen seat view. */
export const game = defineGame({ core: wallDashCore, Seat: WallSeat });
export { WallSeat as Seat };
export default game;

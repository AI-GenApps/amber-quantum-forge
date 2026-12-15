import { fishDashCore } from "@web-games/two-player-core/games/54-fish-dash";
import { defineGame } from "../../catalog";
import { FishSeat } from "./FishSeat";

/** Game 54, Fish Dash: the core plus its split-screen seat view, each seat swimming its own lane. */
export const game = defineGame({ core: fishDashCore, Seat: FishSeat });
export { FishSeat as Seat };
export default game;

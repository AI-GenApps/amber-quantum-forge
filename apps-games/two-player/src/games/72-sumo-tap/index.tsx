import { sumoTapCore } from "@web-games/two-player-core/games/72-sumo-tap";
import { defineGame } from "../../catalog";
import { SumoSeat } from "./SumoSeat";

/** Game 72, Sumo Tap: the core plus its split-screen seat view. */
export const game = defineGame({ core: sumoTapCore, Seat: SumoSeat });
export { SumoSeat as Seat };
export default game;

import { roadDodgeCore } from "@web-games/two-player-core/games/91-road-dodge";
import { defineGame } from "../../catalog";
import { RoadSeat } from "./RoadSeat";

/** Game 91, Road Dodge: the core plus its split-screen seat view. */
export const game = defineGame({ core: roadDodgeCore, Seat: RoadSeat });
export { RoadSeat as Seat };
export default game;

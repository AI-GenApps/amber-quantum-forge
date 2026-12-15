import { circuitCarsCore } from "@web-games/two-player-core/games/39-circuit-cars";
import { defineGame } from "../../catalog";
import { CarSeat } from "./CarSeat";

/**
 * Game 39, Circuit Cars: the pure core and its split-screen seat view. The core turns the track
 * half a turn for the top seat, so every seat draws the whole circuit upright from its own point
 * of view; the track is drawn per seat (the start line is the one thing that is not half-turn
 * symmetric).
 */
export const game = defineGame({ core: circuitCarsCore, Seat: CarSeat });

export { CarSeat as Seat };
export default game;

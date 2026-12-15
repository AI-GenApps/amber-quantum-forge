import { carClashCore } from "@web-games/two-player-core/games/98-car-clash";
import { defineGame } from "../../catalog";
import { CarSeat } from "./CarSeat";

/**
 * Game 98, Car Clash: the pure core and its split-screen seat view. The core hands each seat the
 * arena in its own frame (own car on the left, facing right), so every seat draws the whole arena
 * upright with two big buttons beneath it; it is drawn per seat instead of in a shared Table layer,
 * which would sit under the seats' opaque backgrounds.
 */
export const game = defineGame({ core: carClashCore, Seat: CarSeat });

export { CarSeat as Seat };
export default game;

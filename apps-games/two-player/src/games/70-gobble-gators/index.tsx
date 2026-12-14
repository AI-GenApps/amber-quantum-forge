import { core } from "@web-games/two-player-core/games/70-gobble-gators";
import { defineGame } from "../../catalog";
import { GatorSeat } from "./GatorSeat";

/** Gobble Gators: tap balls of your colour in your half of the pool, first to 50. */
export const game = defineGame({ core, Seat: GatorSeat });
export { GatorSeat as Seat };
export default game;

import { core } from "@web-games/two-player-core/games/42-sushi-snatch";
import { defineGame } from "../../catalog";
import { SushiSeat } from "./SushiSeat";

/** Sushi Snatch: eat the dishes in your half of the turntable, skip the chilli pot, first to 15. */
export const game = defineGame({ core, Seat: SushiSeat });
export { SushiSeat as Seat };
export default game;

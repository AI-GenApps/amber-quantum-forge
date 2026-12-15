import { volleyCore } from "@web-games/two-player-core/games/46-crab-volley";
import { defineGame } from "../../catalog";
import { CrabSeat } from "./CrabSeat";

/** Game 46, Crab Volley: the core plus its split-screen seat view (each seat draws its own half). */
export const game = defineGame({ core: volleyCore, Seat: CrabSeat });
export { CrabSeat as Seat };
export default game;

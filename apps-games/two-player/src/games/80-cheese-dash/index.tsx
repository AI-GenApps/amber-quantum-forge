import { cheeseDashCore } from "@web-games/two-player-core/games/80-cheese-dash";
import { defineGame } from "../../catalog";
import { CheeseSeat } from "./CheeseSeat";

/** Game 80, Cheese Dash: the core plus its split-screen seat view. */
export const game = defineGame({ core: cheeseDashCore, Seat: CheeseSeat });
export { CheeseSeat as Seat };
export default game;

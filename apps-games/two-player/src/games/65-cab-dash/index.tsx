import { cabDashCore } from "@web-games/two-player-core/games/65-cab-dash";
import { defineGame } from "../../catalog";
import { CabSeat } from "./CabSeat";

/** Game 65, Cab Dash: the core plus its split-screen seat view (each seat drives its own road). */
export const game = defineGame({ core: cabDashCore, Seat: CabSeat });
export { CabSeat as Seat };
export default game;

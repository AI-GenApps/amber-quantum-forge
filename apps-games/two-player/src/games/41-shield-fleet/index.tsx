import { shieldCore } from "@web-games/two-player-core/games/41-shield-fleet";
import { defineGame } from "../../catalog";
import { ShieldSeat } from "./ShieldSeat";

/** Game 41, Shield Fleet: the core plus its split-screen seat view (each seat draws its half of the sea). */
export const game = defineGame({ core: shieldCore, Seat: ShieldSeat });
export { ShieldSeat as Seat };
export default game;

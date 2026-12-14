import { fleetHuntCore } from "@web-games/two-player-core/games/96-fleet-hunt";
import { defineGame } from "../../catalog";
import { FleetSeat } from "./FleetSeat";

/** Game 96, Fleet Hunt: the core plus its split-screen seat view (hidden fleets, pass the device). */
export const game = defineGame({ core: fleetHuntCore, Seat: FleetSeat });
export { FleetSeat as Seat };
export default game;

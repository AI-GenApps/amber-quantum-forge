import { airHockeyCore } from "@web-games/two-player-core/games/73-air-hockey";
import { defineGame } from "../../catalog";
import { HockeySeat } from "./HockeySeat";

/** Air Hockey, ready for the catalog: the pure core and the seat view. */
export const game = defineGame({ core: airHockeyCore, Seat: HockeySeat });

export { HockeySeat } from "./HockeySeat";
export default game;

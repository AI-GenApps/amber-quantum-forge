import { critterStackCore } from "@web-games/two-player-core/games/19-critter-stack";
import { defineGame } from "../../catalog";
import { CritterSeat } from "./CritterSeat";

/** Critter Stack, ready for the catalog: the pure core and the seat view. */
export const game = defineGame({ core: critterStackCore, Seat: CritterSeat });

export { CritterSeat } from "./CritterSeat";
export default game;

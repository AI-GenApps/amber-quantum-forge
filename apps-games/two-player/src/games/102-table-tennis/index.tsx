import { tableTennisCore } from "@web-games/two-player-core/games/102-table-tennis";
import { defineGame } from "../../catalog";
import { TennisSeat } from "./TennisSeat";

/** Table Tennis, ready for the catalog: the pure core and the seat view. */
export const game = defineGame({ core: tableTennisCore, Seat: TennisSeat });

export { TennisSeat } from "./TennisSeat";
export default game;

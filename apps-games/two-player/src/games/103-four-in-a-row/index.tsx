import { fourInARowCore } from "@web-games/two-player-core/games/103-four-in-a-row";
import { defineGame } from "../../catalog";
import { FourSeat } from "./FourSeat";

/** Game 103, Four in a Row: the core plus its split-screen seat view. */
export const game = defineGame({ core: fourInARowCore, Seat: FourSeat });
export { FourSeat as Seat };
export default game;

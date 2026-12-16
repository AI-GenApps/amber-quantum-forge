import { tugOfWarCore } from "@web-games/two-player-core/games/31-tug-of-war";
import { defineGame } from "../../catalog";
import { TugSeat } from "./TugSeat";

/** Game 31, Tug of War: the core plus its split-screen seat view. */
export const game = defineGame({ core: tugOfWarCore, Seat: TugSeat });
export { TugSeat as Seat };
export default game;

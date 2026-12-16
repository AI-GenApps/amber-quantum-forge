import { flowHoopsCore } from "@web-games/two-player-core/games/85-flow-hoops";
import { defineGame } from "../../catalog";
import { FlowSeat } from "./FlowSeat";

/**
 * Game 85, Flow Hoops: the pure core and its split-screen seat view. Each seat draws its own tank
 * large with two big buttons below it and the rival's tank small in the corner, so there is no
 * shared Table layer (the core already hands each seat both tanks in its own frame).
 */
export const game = defineGame({ core: flowHoopsCore, Seat: FlowSeat });

export { FlowSeat as Seat };
export default game;

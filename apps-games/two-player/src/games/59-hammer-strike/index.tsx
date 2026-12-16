import { hammerStrikeCore } from "@web-games/two-player-core/games/59-hammer-strike";
import { defineGame } from "../../catalog";
import { HammerSeat } from "./HammerSeat";

/** Game 59, Hammer Strike: the core plus its split-screen seat view (one strength scale per seat). */
export const game = defineGame({ core: hammerStrikeCore, Seat: HammerSeat });
export { HammerSeat as Seat };
export default game;

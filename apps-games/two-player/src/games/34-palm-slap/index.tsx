import { palmSlapCore } from "@web-games/two-player-core/games/34-palm-slap";
import { defineGame } from "../../catalog";
import { PalmSeat } from "./PalmSeat";

/** Game 34, Palm Slap: the core plus its split-screen seat view. */
export const game = defineGame({ core: palmSlapCore, Seat: PalmSeat });
export { PalmSeat as Seat };
export default game;

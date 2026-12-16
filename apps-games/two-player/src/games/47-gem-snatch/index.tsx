import { gemCore } from "@web-games/two-player-core/games/47-gem-snatch";
import { defineGame } from "../../catalog";
import { GemSeat } from "./GemSeat";

/** Game 47, Gem Snatch: the core plus its split-screen seat view (a vault, a gem and a hand per seat). */
export const game = defineGame({ core: gemCore, Seat: GemSeat });
export { GemSeat as Seat };
export default game;

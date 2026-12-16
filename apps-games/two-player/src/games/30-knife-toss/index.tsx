import { knifeTossCore } from "@web-games/two-player-core/games/30-knife-toss";
import { defineGame } from "../../catalog";
import { KnifeSeat } from "./KnifeSeat";

/** Game 30, Knife Toss: the pure core and the split-screen seat view (the shared log seen from each side). */
export const game = defineGame({ core: knifeTossCore, Seat: KnifeSeat });

export { KnifeSeat as Seat };
export default game;

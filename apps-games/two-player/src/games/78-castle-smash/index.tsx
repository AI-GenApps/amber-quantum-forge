import { castleSmashCore } from "@web-games/two-player-core/games/78-castle-smash";
import { defineGame } from "../../catalog";
import { CastleSeat } from "./CastleSeat";

/** Game 78, Castle Smash: the core plus its split-screen seat view (one courtyard and cannon per seat). */
export const game = defineGame({ core: castleSmashCore, Seat: CastleSeat });
export { CastleSeat as Seat };
export default game;

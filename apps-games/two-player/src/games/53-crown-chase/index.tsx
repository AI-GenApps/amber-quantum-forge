import { crownChaseCore } from "@web-games/two-player-core/games/53-crown-chase";
import { defineGame } from "../../catalog";
import { CrownSeat } from "./CrownSeat";

/**
 * Game 53, Crown Chase: the core plus its split-screen seat view. The whole yard is drawn in each
 * seat's own region (a Table layer would sit under the opaque seats), upright, you at the bottom.
 */
export const game = defineGame({ core: crownChaseCore, Seat: CrownSeat });
export { CrownSeat as Seat };
export default game;

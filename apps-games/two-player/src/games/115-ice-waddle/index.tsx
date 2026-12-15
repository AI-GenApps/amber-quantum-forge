import { iceWaddleCore } from "@web-games/two-player-core/games/115-ice-waddle";
import { defineGame } from "../../catalog";
import { IceSeat } from "./IceSeat";

/**
 * Game 115, Ice Waddle: the core plus its split-screen seat view. The rink fits one seat region,
 * so each seat draws the whole rink upright from its own end (no shared Table layer).
 */
export const game = defineGame({ core: iceWaddleCore, Seat: IceSeat });
export { IceSeat as Seat };
export default game;

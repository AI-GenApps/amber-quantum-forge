import { miniSoccerCore } from "@web-games/two-player-core/games/108-mini-soccer";
import { defineGame } from "../../catalog";
import { SoccerSeat } from "./SoccerSeat";

/**
 * Game 108, Mini Soccer: the pure core and its split-screen seat view. The core hands each seat
 * the pitch in its own frame (own goal at the bottom), so every seat draws the whole pitch
 * upright; it is drawn per seat instead of in a shared Table layer, which would sit under the
 * seats' opaque backgrounds. One floating stick runs the field player; the keeper is automatic.
 */
export const game = defineGame({ core: miniSoccerCore, Seat: SoccerSeat });

export { SoccerSeat as Seat };
export default game;

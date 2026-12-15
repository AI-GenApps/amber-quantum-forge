import { core } from "@web-games/two-player-core/games/112-hoops-duel";
import { defineGame } from "../../catalog";
import { HoopsSeat } from "./HoopsSeat";

/**
 * Game 112, Hoops Duel: the pure core and its split-screen seat view. The core hands each seat the
 * court turned so its half is at the bottom and the hoop it shoots at is at the top, so every seat
 * draws the whole court upright; the court is drawn per seat (a shared Table layer sits under the
 * seats' opaque backgrounds).
 */
export const game = defineGame({ core, Seat: HoopsSeat });

export { HoopsSeat as Seat };
export default game;

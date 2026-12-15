import { brickRallyCore } from "@web-games/two-player-core/games/101-brick-rally";
import { defineGame } from "../../catalog";
import { RallySeat } from "./RallySeat";

/**
 * Game 101, Brick Rally: the pure core and its split-screen seat view. The core turns the court
 * half a turn for the top seat, so every seat draws the whole court upright with its own paddle
 * along the bottom; the court is drawn per seat instead of in a shared Table layer (a Table sits
 * under the seats' opaque backgrounds).
 */
export const game = defineGame({ core: brickRallyCore, Seat: RallySeat });

export { RallySeat as Seat };
export default game;

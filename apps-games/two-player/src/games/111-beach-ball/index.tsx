import { beachBallCore } from "@web-games/two-player-core/games/111-beach-ball";
import { defineGame } from "../../catalog";
import { BallSeat } from "./BallSeat";

/**
 * Game 111, Beach Ball: the pure core and its split-screen seat view. The core turns the pool half
 * a turn for the top seat, so every seat draws the whole pool upright with its own end at the
 * bottom; the lagoon is drawn per seat instead of in a shared Table layer (a Table sits under the
 * seats' opaque backgrounds).
 */
export const game = defineGame({ core: beachBallCore, Seat: BallSeat });

export { BallSeat as Seat };
export default game;

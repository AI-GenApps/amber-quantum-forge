import { spinnerBowlCore } from "@web-games/two-player-core/games/29-spinner-bowl";
import { defineGame } from "../../catalog";
import { SpinnerSeat } from "./SpinnerSeat";

/**
 * Game 29, Spinner Bowl: the core plus its split-screen seat view. The bowl is round and fits one
 * seat region, so each seat draws the whole bowl upright from its own end (no shared Table layer).
 */
export const game = defineGame({ core: spinnerBowlCore, Seat: SpinnerSeat });
export { SpinnerSeat as Seat };
export default game;

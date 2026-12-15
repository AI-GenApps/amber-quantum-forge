import { spikeGridCore } from "@web-games/two-player-core/games/88-spike-grid";
import { defineGame } from "../../catalog";
import { SpikeSeat } from "./SpikeSeat";

/**
 * Game 88, Spike Grid: the pure core and its split-screen seat view. The core already turns the
 * floor, stones, lines and tiles into each seat's own frame, so every seat draws the whole floor
 * upright with its own hopper at the bottom; no shared Table layer is needed.
 */
export const game = defineGame({ core: spikeGridCore, Seat: SpikeSeat });

export { SpikeSeat as Seat };
export default game;

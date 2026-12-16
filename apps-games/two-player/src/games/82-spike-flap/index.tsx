import { spikeFlapCore } from "@web-games/two-player-core/games/82-spike-flap";
import { defineGame } from "../../catalog";
import { SpikeSeat } from "./SpikeSeat";

/** Game 82, Spike Flap: the core plus its split-screen seat view (one sky per seat). */
export const game = defineGame({ core: spikeFlapCore, Seat: SpikeSeat });
export { SpikeSeat as Seat };
export default game;

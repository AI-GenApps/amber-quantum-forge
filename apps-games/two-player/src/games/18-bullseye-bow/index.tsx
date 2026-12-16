import { bullseyeBowCore } from "@web-games/two-player-core/games/18-bullseye-bow";
import { defineGame } from "../../catalog";
import { BullseyeSeat } from "./BullseyeSeat";

export { BullseyeSeat } from "./BullseyeSeat";

/** Bullseye Bow (18): the shell mounts `game`; each seat draws its own upright straw target. */
export const game = defineGame({ core: bullseyeBowCore, Seat: BullseyeSeat });

export default game;

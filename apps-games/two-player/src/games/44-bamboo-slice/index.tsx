import { bambooSliceCore } from "@web-games/two-player-core/games/44-bamboo-slice";
import { defineGame } from "../../catalog";
import { BambooSeat } from "./BambooSeat";

export { BambooSeat } from "./BambooSeat";

/** Bamboo Slice (44): the shell mounts `game`; each seat draws its own upright field. */
export const game = defineGame({ core: bambooSliceCore, Seat: BambooSeat });

export default game;

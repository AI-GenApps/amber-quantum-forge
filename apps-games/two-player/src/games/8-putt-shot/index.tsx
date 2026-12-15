import { puttShotCore } from "@web-games/two-player-core/games/8-putt-shot";
import { defineGame } from "../../catalog";
import { PuttShotSeat } from "./PuttShotSeat";

export { PuttShotSeat } from "./PuttShotSeat";

/** Putt Shot (8): the shell mounts `game`; each seat draws the same course upright. */
export const game = defineGame({ core: puttShotCore, Seat: PuttShotSeat });

export default game;

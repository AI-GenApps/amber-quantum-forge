import { powerKickGolfCore } from "@web-games/two-player-core/games/100-power-kick-golf";
import { defineGame } from "../../catalog";
import { PowerKickSeat } from "./PowerKickSeat";

export { PowerKickSeat } from "./PowerKickSeat";

/** Power Kick Golf (100): the shell mounts `game`; each seat draws the same pitch upright. */
export const game = defineGame({ core: powerKickGolfCore, Seat: PowerKickSeat });

export default game;

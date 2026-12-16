import { miniGolfCore } from "@web-games/two-player-core/games/75-mini-golf";
import { defineGame } from "../../catalog";
import { MiniGolfSeat } from "./MiniGolfSeat";

export { MiniGolfSeat } from "./MiniGolfSeat";

/** Mini Golf (75): the shell mounts `game`; each seat draws the same hole with its tee nearest. */
export const game = defineGame({ core: miniGolfCore, Seat: MiniGolfSeat });

export default game;

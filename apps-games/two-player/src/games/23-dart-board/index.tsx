import { dartBoardCore } from "@web-games/two-player-core/games/23-dart-board";
import { defineGame } from "../../catalog";
import { DartSeat } from "./DartSeat";

export { DartSeat } from "./DartSeat";

/** Dart Board (23): the shell mounts `game`; each seat draws its own upright board. */
export const game = defineGame({ core: dartBoardCore, Seat: DartSeat });

export default game;

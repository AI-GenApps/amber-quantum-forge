import { core } from "@web-games/two-player-core/games/37-rock-paper-scissors";
import { defineGame } from "../../catalog";
import { RpsSeat } from "./RpsSeat";

/** Rock Paper Scissors: both players lock a choice before the third beat. First to 3 wins. */
export const game = defineGame({ core, Seat: RpsSeat });
export default game;

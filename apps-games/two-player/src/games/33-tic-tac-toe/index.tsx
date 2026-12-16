import { core } from "@web-games/two-player-core/games/33-tic-tac-toe";
import { defineGame } from "../../catalog";
import { TicTacToeSeat } from "./TicTacToeSeat";

/** Tic Tac Toe: three in a row wins the round. Red draws crosses, Blue draws rings. */
export const game = defineGame({ core, Seat: TicTacToeSeat });
export default game;

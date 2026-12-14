import { chessCore } from "@web-games/two-player-core/games/74-chess";
import { defineGame } from "../../catalog";
import { ChessSeat } from "./ChessSeat";

/** Game 74, Chess: the core (chess-core rules and search) plus its split-screen seat view. */
export const game = defineGame({ core: chessCore, Seat: ChessSeat });
export { ChessSeat as Seat };
export default game;

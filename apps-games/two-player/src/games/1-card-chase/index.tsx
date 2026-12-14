import { core } from "@web-games/two-player-core/games/1-card-chase";
import { defineGame } from "../../catalog";
import { ChaseSeat } from "./ChaseSeat";

/** Card Chase: draw a card, move a pawn round the ring, bump rivals home, fill your castle first. */
export const game = defineGame({ core, Seat: ChaseSeat });
export { ChaseSeat as Seat };
export default game;

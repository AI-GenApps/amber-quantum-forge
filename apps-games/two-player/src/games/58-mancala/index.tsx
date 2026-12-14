import { core } from "@web-games/two-player-core/games/58-mancala";
import { defineGame } from "../../catalog";
import { MancalaSeat } from "./MancalaSeat";

/** Mancala: sow the stones of a pit counter-clockwise, bank them, and capture across the tray. */
export const game = defineGame({ core, Seat: MancalaSeat });
export { MancalaSeat as Seat };
export default game;

import { checkersCore } from "@web-games/two-player-core/games/45-checkers";
import { defineGame } from "../../catalog";
import { CheckersSeat } from "./CheckersSeat";

/** Game 45, Checkers: the core plus its split-screen seat view. */
export const game = defineGame({ core: checkersCore, Seat: CheckersSeat });
export { CheckersSeat as Seat };
export default game;

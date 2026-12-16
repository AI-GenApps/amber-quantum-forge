import { dotsAndBoxesCore } from "@web-games/two-player-core/games/84-dots-and-boxes";
import { defineGame } from "../../catalog";
import { DotsSeat } from "./DotsSeat";

/** Game 84, Dots and Boxes: the core plus its split-screen seat view. */
export const game = defineGame({ core: dotsAndBoxesCore, Seat: DotsSeat });
export { DotsSeat as Seat };
export default game;

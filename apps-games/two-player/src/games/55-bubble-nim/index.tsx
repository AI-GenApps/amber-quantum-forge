import { bubbleNimCore } from "@web-games/two-player-core/games/55-bubble-nim";
import { defineGame } from "../../catalog";
import { BubbleNimSeat } from "./BubbleNimSeat";

/** Game 55, Bubble Nim: the core plus its split-screen seat view. */
export const game = defineGame({ core: bubbleNimCore, Seat: BubbleNimSeat });
export { BubbleNimSeat as Seat };
export default game;

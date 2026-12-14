import { dotBloomCore } from "@web-games/two-player-core/games/64-dot-bloom";
import { defineGame } from "../../catalog";
import { DotBloomSeat } from "./DotBloomSeat";

/** Game 64, Dot Bloom: the core plus its split-screen seat view. */
export const game = defineGame({ core: dotBloomCore, Seat: DotBloomSeat });
export { DotBloomSeat as Seat };
export default game;

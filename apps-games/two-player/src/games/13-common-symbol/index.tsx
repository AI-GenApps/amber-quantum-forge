import { core } from "@web-games/two-player-core/games/13-common-symbol";
import { defineGame } from "../../catalog";
import { CommonSeat } from "./CommonSeat";

/** Common Symbol: two round cards share exactly one symbol; tap it before the other player does. */
export const game = defineGame({ core, Seat: CommonSeat });

export { CommonSeat } from "./CommonSeat";
export default game;

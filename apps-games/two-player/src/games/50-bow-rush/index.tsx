import { bowRushCore } from "@web-games/two-player-core/games/50-bow-rush";
import { defineGame } from "../../catalog";
import { BowSeat } from "./BowSeat";

export { BowSeat } from "./BowSeat";

/** Bow Rush (50): the shell mounts `game`; each seat draws its own upright lane. */
export const game = defineGame({ core: bowRushCore, Seat: BowSeat });

export default game;

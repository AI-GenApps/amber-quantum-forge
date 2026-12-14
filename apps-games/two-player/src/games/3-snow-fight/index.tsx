import { snowFightCore } from "@web-games/two-player-core/games/3-snow-fight";
import { defineGame } from "../../catalog";
import { SnowSeat } from "./SnowSeat";

/** Game 3, Snow Fight: the core plus its split-screen seat view (the arena upright for each seat, pull back to throw). */
export const game = defineGame({ core: snowFightCore, Seat: SnowSeat });
export { SnowSeat as Seat };
export default game;

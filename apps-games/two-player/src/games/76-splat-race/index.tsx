import { splatRaceCore } from "@web-games/two-player-core/games/76-splat-race";
import { defineGame } from "../../catalog";
import { SplatSeat } from "./SplatSeat";

/** Game 76, Splat Race: the core plus its split-screen seat view. */
export const game = defineGame({ core: splatRaceCore, Seat: SplatSeat });
export { SplatSeat as Seat };
export default game;

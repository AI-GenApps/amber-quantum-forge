import { trackRacersCore } from "@web-games/two-player-core/games/17-track-racers";
import { defineGame } from "../../catalog";
import { RacerSeat } from "./RacerSeat";

/** Game 17, Track Racers: the pure core and the split-screen seat view (one throttle pad per seat). */
export const game = defineGame({ core: trackRacersCore, Seat: RacerSeat });

export { RacerSeat as Seat };
export default game;

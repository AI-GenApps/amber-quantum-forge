import { beatMatchCore } from "@web-games/two-player-core/games/109-beat-match";
import { defineGame } from "../../catalog";
import { BeatSeat } from "./BeatSeat";

/** Game 109, Beat Match: the core plus its split-screen seat view (two pads per seat, one shared chart). */
export const game = defineGame({ core: beatMatchCore, Seat: BeatSeat });
export { BeatSeat as Seat };
export default game;

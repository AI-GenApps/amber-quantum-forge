import { tenPinBowlingCore } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { defineGame } from "../../catalog";
import { BowlSeat } from "./BowlSeat";

export { BowlSeat } from "./BowlSeat";

/** Ten Pin Bowling (79): the shell mounts `game`; each seat draws its own upright lane. */
export const game = defineGame({ core: tenPinBowlingCore, Seat: BowlSeat });

export default game;

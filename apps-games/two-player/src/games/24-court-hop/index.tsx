import { courtHopCore } from "@web-games/two-player-core/games/24-court-hop";
import { defineGame } from "../../catalog";
import { CourtSeat } from "./CourtSeat";

/**
 * Game 24, Court Hop: the pure core and its split-screen seat view. Each seat draws the whole
 * court itself, mirrored so its own hopper stands at the left end: a shared Table layer would sit
 * under the seats' opaque backgrounds, and each player reads a side view best upright.
 */
export const game = defineGame({ core: courtHopCore, Seat: CourtSeat });

export { CourtSeat as Seat };
export default game;

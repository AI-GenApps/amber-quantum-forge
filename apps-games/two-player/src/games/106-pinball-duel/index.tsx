import { pinballDuelCore } from "@web-games/two-player-core/games/106-pinball-duel";
import { defineGame } from "../../catalog";
import { PinballSeat } from "./PinballSeat";

/**
 * Game 106, Pinball Duel: the pure core and its split-screen seat view. The core hands each seat
 * the table in its own frame (own flippers and drain at the bottom), so every seat draws the whole
 * table upright; it is drawn per seat instead of in a shared Table layer, which would sit under
 * the seats' opaque backgrounds.
 */
export const game = defineGame({ core: pinballDuelCore, Seat: PinballSeat });

export { PinballSeat as Seat };
export default game;

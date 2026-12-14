import { core } from "@web-games/two-player-core/games/7-tri-match";
import { defineGame } from "../../catalog";
import { TriSeat } from "./TriSeat";

/** Tri-Match: press Claim first, then tap three cards that make a trio. First to 6 wins. */
export const game = defineGame({ core, Seat: TriSeat });
export { TriSeat as Seat };
export default game;

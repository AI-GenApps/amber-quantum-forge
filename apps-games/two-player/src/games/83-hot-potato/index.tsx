import { core } from "@web-games/two-player-core/games/83-hot-potato";
import { defineGame } from "../../catalog";
import { PotatoSeat } from "./PotatoSeat";

/** Hot Potato: tap with the marker in the green zone to throw the potato before the fuse ends. */
export const game = defineGame({ core, Seat: PotatoSeat });
export { PotatoSeat as Seat };
export default game;

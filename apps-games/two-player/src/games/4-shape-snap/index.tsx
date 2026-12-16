import { core } from "@web-games/two-player-core/games/4-shape-snap";
import { defineGame } from "../../catalog";
import { SnapSeat } from "./SnapSeat";

/** Shape Snap: tap the tray item that matches the card, or the odd one out when none does. */
export const game = defineGame({ core, Seat: SnapSeat });
export default game;

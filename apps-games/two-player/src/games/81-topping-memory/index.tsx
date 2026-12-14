import { core } from "@web-games/two-player-core/games/81-topping-memory";
import { defineGame } from "../../catalog";
import { TopSeat } from "./TopSeat";

/** Topping Memory: watch the pizza being built, rebuild it from your tray and ring your bell. */
export const game = defineGame({ core, Seat: TopSeat });
export { TopSeat } from "./TopSeat";
export default game;

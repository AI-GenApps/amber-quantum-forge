import { slashCore } from "@web-games/two-player-core/games/110-fruit-slash";
import { defineGame } from "../../catalog";
import { FruitSeat } from "./FruitSeat";

/** Game 110, Fruit Slash: the core plus its split-screen seat view (a medallion and a blade per seat). */
export const game = defineGame({ core: slashCore, Seat: FruitSeat });
export { FruitSeat as Seat };
export default game;

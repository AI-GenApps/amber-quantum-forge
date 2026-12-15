import { carromCore } from "@web-games/two-player-core/games/86-carrom";
import { defineGame } from "../../catalog";
import { CarromSeat } from "./CarromSeat";

export { CarromSeat } from "./CarromSeat";

/** Carrom (86): the shell mounts `game`; each seat draws the whole board upright. */
export const game = defineGame({ core: carromCore, Seat: CarromSeat });

export default game;

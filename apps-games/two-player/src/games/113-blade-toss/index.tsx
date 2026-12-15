import { bladeTossCore } from "@web-games/two-player-core/games/113-blade-toss";
import { defineGame } from "../../catalog";
import { BladeSeat } from "./BladeSeat";

export { BladeSeat } from "./BladeSeat";

/** Blade Toss (113): the shell mounts `game`; each seat draws its half of the field upright. */
export const game = defineGame({ core: bladeTossCore, Seat: BladeSeat });

export default game;

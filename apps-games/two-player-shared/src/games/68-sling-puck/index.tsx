import { core as slingPuckCore } from "@web-games/two-player-core/games/68-sling-puck";
import { defineGame } from "../../catalog";
import { SlingSeat } from "./SlingSeat";

export { SlingSeat } from "./SlingSeat";

/** Glacier Flick (68): the shell mounts `game`; each seat draws the whole rink upright. */
export const game = defineGame({ core: slingPuckCore, Seat: SlingSeat });

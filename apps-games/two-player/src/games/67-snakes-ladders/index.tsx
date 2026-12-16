import { snakesLaddersCore } from "@web-games/two-player-core/games/67-snakes-ladders";
import { defineGame } from "../../catalog";
import { SnakesSeat } from "./SnakesSeat";

export { SnakesSeat } from "./SnakesSeat";

/** Snakes & Ladders (67): the shell mounts `game`; each seat draws its own upright board. */
export const game = defineGame({ core: snakesLaddersCore, Seat: SnakesSeat });

export default game;

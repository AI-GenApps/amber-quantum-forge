import { cannonDuelCore } from "@web-games/two-player-core/games/25-cannon-duel";
import { defineGame } from "../../catalog";
import { CannonSeat } from "./CannonSeat";

export { CannonSeat } from "./CannonSeat";

/** Cannon Duel (25): the shell mounts `game`; each seat draws its own upright arena. */
export const game = defineGame({ core: cannonDuelCore, Seat: CannonSeat });

export default game;

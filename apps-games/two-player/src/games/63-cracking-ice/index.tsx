import { iceCore } from "@web-games/two-player-core/games/63-cracking-ice";
import { defineGame } from "../../catalog";
import { IceSeat } from "./IceSeat";

/** Game 63, Cracking Ice: the core plus its split-screen seat view (each seat draws its half of the floor). */
export const game = defineGame({ core: iceCore, Seat: IceSeat });
export { IceSeat as Seat };
export default game;

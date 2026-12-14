import { moleCore } from "@web-games/two-player-core/games/43-mole-pop";
import { defineGame } from "../../catalog";
import { MoleSeat } from "./MoleSeat";

/** Game 43, Mole Pop: the core plus its split-screen seat view (two 3 by 3 mole fields). */
export const game = defineGame({ core: moleCore, Seat: MoleSeat });
export { MoleSeat as Seat };
export default game;

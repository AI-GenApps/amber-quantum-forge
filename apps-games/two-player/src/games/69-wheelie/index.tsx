import { core as wheelieCore } from "@web-games/two-player-core/games/69-wheelie";
import { defineGame } from "../../catalog";
import { WheelieSeat } from "./WheelieSeat";

/** Game 69, One-Wheel Wonder: the core plus its split-screen seat view. */
export const game = defineGame({ core: wheelieCore, Seat: WheelieSeat });
export { WheelieSeat as Seat };

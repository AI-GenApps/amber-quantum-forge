import { core as stampedeCore } from "@web-games/two-player-core/games/93-stampede";
import { defineGame } from "../../catalog";
import { StampedeSeat } from "./StampedeSeat";

/** Game 93, Boulder Leap: the core plus its split-screen seat view. */
export const game = defineGame({ core: stampedeCore, Seat: StampedeSeat });
export { StampedeSeat as Seat };

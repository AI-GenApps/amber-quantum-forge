import { animalQuizCore } from "@web-games/two-player-core/games/97-animal-quiz";
import { defineGame } from "../../catalog";
import { AnimalSeat } from "./AnimalSeat";

/** Game 97, Animal Quiz: hidden-animal deduction on the shared question engine, with its own seat view. */
export const game = defineGame({ core: animalQuizCore, Seat: AnimalSeat });
export { AnimalSeat as Seat };
export default game;

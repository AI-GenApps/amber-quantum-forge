import { core } from "@web-games/two-player-core/games/89-dice-sheet-2";
import { defineGame } from "../../catalog";
import { createDiceSheetSeat } from "../10-dice-sheet";
import { SHAPES_SPEC } from "./spec";

/** The seat view of Dice Sheet 2: the shared dice-sheet view on the shorter sheet. */
export const DiceSheet2Seat = createDiceSheetSeat(SHAPES_SPEC);

/** Dice Sheet 2: the same five-dice turn with eleven rows, shape icons and no bonus. */
export const game = defineGame({ core, Seat: DiceSheet2Seat });
export { SHAPES_SPEC } from "./spec";
export default game;

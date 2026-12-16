import { core } from "@web-games/two-player-core/games/10-dice-sheet";
import { defineGame } from "../../catalog";
import { createDiceSheetSeat } from "./DiceSheetSeat";
import { CLASSIC_SPEC } from "./spec";

/** The seat view of Dice Sheet; game 89 builds its own from the same pieces. */
export const DiceSheetSeat = createDiceSheetSeat(CLASSIC_SPEC);

/** Dice Sheet: five dice, three rolls, thirteen rows each, highest total wins. */
export const game = defineGame({ core, Seat: DiceSheetSeat });

export { createDiceSheetSeat } from "./DiceSheetSeat";
export { RowIcon } from "./RowIcon";
export type { Glyph, RowStyle, SheetSpec } from "./spec";
export { CLASSIC_SPEC, many, UPPER_STYLES } from "./spec";
export default game;

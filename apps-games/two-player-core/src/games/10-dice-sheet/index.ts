import { createDiceSheetCore } from "./engine";
import { CLASSIC_SHEET } from "./sheet";

export { createDiceSheetBot, DICE_BOT_LEVELS } from "./bot";
export { createDiceSheetCore, DICE_THINK_TICKS } from "./engine";
export { createDiceRules, type DiceRules } from "./rules";
export * from "./sheet";
export type { DiceAction, DiceState, DiceView, SheetEntries } from "./types";

/** Catalog metadata for game 10. */
export const metadata = {
  id: 10,
  slug: "dice-sheet",
  name: "Dice Sheet",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** Five dice, up to three rolls a turn, thirteen rows; higher total after 13 turns each wins. */
export const core = createDiceSheetCore("10-dice-sheet", CLASSIC_SHEET);

export const diceSheetCore = core;
export const diceSheetMetadata = metadata;
export const meta = metadata;

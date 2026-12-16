import { createDiceSheetCore } from "../10-dice-sheet";
import { SHAPES_SHEET } from "./shapes";

export {
  createDiceSheetBot,
  createDiceSheetCore,
  type DiceAction,
  type DiceState,
  type DiceView,
} from "../10-dice-sheet";
export { SHAPES_SHEET } from "./shapes";

/** Catalog metadata for game 89. */
const metadata = {
  id: 89,
  slug: "dice-sheet-2",
  name: "Dice Sheet 2",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/** The shared dice-sheet engine with the shorter eleven-row sheet and no bonus. */
export const core = createDiceSheetCore("89-dice-sheet-2", SHAPES_SHEET);

const _diceSheet2Metadata = metadata;
export const meta = metadata;

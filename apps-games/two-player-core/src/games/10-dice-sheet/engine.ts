import type { LevelTable } from "../../bot/types";
import type { GameCore } from "../../match/types";
import { createDiceSheetBot } from "./bot";
import { createDiceRules } from "./rules";
import type { SheetConfig } from "./sheet";
import type { DiceAction, DiceState, DiceView } from "./types";

/** Fixed steps a bot waits before each action: 0.9, 0.7 and 0.5 seconds. */
export const DICE_THINK_TICKS: LevelTable<number> = { 1: 54, 2: 42, 3: 30 };

/**
 * Builds a dice-sheet game from a sheet config: one round per match (a round is every turn of
 * both sheets), equal totals are a drawn match. Games 10 and 89 are two configs of this engine.
 */
export const createDiceSheetCore = (
  id: string,
  config: SheetConfig,
): GameCore<DiceState, DiceAction, DiceView> => {
  const rules = createDiceRules(config);
  return {
    id,
    kind: "turn",
    match: { pointsToWin: 1, maxRounds: 1 },
    bot: createDiceSheetBot(config),
    botThinkTicks: DICE_THINK_TICKS,
    init: rules.init,
    actor: (state) => state.turn,
    isLegal: rules.isLegal,
    apply: rules.apply,
    legalActions: rules.legalActions,
    outcome: rules.outcome,
    score: rules.totals,
    view: rules.view,
  };
};

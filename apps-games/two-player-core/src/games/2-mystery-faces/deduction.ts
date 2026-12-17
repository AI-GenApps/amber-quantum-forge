import type { Bot } from "../../bot/types";
import type { GameCore } from "../../match/types";
import { DEDUCTION_THINK_TICKS } from "./deduction-bot";
import { createDeductionRules } from "./deduction-rules";
import type {
  DeductionAction,
  DeductionRoster,
  DeductionState,
  DeductionView,
} from "./deduction-types";

/**
 * The hidden-face deduction engine: candidate filtering, split scoring, the pick, ask and guess
 * phases. It is roster-agnostic: game 97 (Animal Quiz) imports this file by relative path and
 * supplies its own roster and question table, with its own id and core.
 */
export * from "./deduction-bot";
export * from "./deduction-rules";
export * from "./deduction-types";

/** Builds the core of a deduction game from its id, roster and bot. First to 2, at most 3 rounds. */
export const createDeductionCore = <F>(
  id: string,
  roster: DeductionRoster<F>,
  bot: Bot<DeductionView, DeductionAction | null>,
): GameCore<DeductionState, DeductionAction, DeductionView> => {
  const rules = createDeductionRules(roster);
  return {
    id,
    kind: "turn",
    match: { pointsToWin: 2, maxRounds: 3 },
    passDevice: true,
    bot,
    botThinkTicks: DEDUCTION_THINK_TICKS,
    init: rules.init,
    actor: rules.actor,
    isLegal: rules.isLegal,
    apply: (state, seat, action) => rules.apply(state, seat, action),
    legalActions: rules.legalActions,
    outcome: rules.outcome,
    score: rules.score,
    view: rules.view,
  };
};

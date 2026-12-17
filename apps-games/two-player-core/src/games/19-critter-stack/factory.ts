import type { GameCore } from "../../match/types";
import { createStackBot } from "./bot";
import {
  actor,
  apply,
  createState,
  isLegal,
  legalActions,
  outcome,
  score,
  step,
  view,
} from "./rules";
import type { StackAction, StackConfig, StackState, StackView } from "./types";

/**
 * The stack engine as a game: alternating drops onto a narrow platform, first seat to send a piece
 * off it loses the round. Games 19 and 99 call this with their own config; the rules, the physics
 * and the bot are the same code.
 */
export const createStackCore = (
  config: StackConfig,
): GameCore<StackState, StackAction, StackView> => ({
  id: config.id,
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createStackBot(),
  init: (context) => createState(config, context),
  actor,
  isLegal,
  apply: (state, seat, action) => apply(state, seat, action),
  step: (state) => step(state),
  legalActions,
  outcome,
  score,
  view,
});

import type { GameCore } from "../../match/types";
import { SHUT_THINK_TICKS, shutBot } from "./bot";
import { apply, initialState, isLegal, legalActions, outcome, standing, view } from "./rules";
import type { ShutAction, ShutState, ShutView } from "./types";

export {
  EASY_FEWEST_CHANCE,
  MEDIUM_RANDOM_CHANCE,
  matchingSets,
  SHUT_THINK_TICKS,
  shutBot,
} from "./bot";
export { actionError, initialState, isLegal, legalActions, standing, view } from "./rules";
export { beatChances, expectedScores, ROLL_CHANCE } from "./solver";
export { canMake, isValidShut, subsetsSumming, sumOf } from "./tiles";
export * from "./types";

/** Catalog metadata for game 92. */
export const metadata = {
  id: 92,
  slug: "shut-the-box",
  name: "Shut the Box",
  arch: "CD",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Twelve tiles per seat, two dice a roll: shut tiles that add up to the roll until none can be
 * made; the lower sum of open tiles wins the round. First to 2 round wins, at most 3 rounds.
 */
export const core: GameCore<ShutState, ShutAction, ShutView> = {
  id: "92-shut-the-box",
  kind: "turn",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: shutBot,
  botThinkTicks: SHUT_THINK_TICKS,
  init: initialState,
  actor: (state) => (state.phase === "done" ? null : state.turn),
  isLegal,
  apply: (state, seat, action, { rng }) => apply(state, seat, action, rng),
  legalActions,
  outcome,
  score: standing,
  view,
};

export const shutTheBoxCore = core;
export const shutTheBoxMetadata = metadata;
export const meta = metadata;

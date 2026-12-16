import type { GameCore } from "../../match/types";
import { createMathBot } from "./bot";
import {
  applyAnswer,
  initMath,
  isLegalAnswer,
  type MathAction,
  type MathState,
  type MathView,
  outcomeOf,
  stepMath,
  viewOf,
} from "./rules";

export { createMathBot } from "./bot";
export type { Expression, Question } from "./questions";
export type { MathAction, MathState, MathView } from "./rules";

/** Catalog metadata for game 56. */
export const metadata = {
  id: 56,
  slug: "quick-math",
  name: "Quick Math",
  arch: "RT",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * Real-time multiple-choice arithmetic race: one round, first to 10 points. The first answer to
 * each question closes it; a right answer scores for that seat, a wrong one for the rival.
 */
export const core: GameCore<MathState, MathAction, MathView> = {
  id: "56-quick-math",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createMathBot(),
  init: ({ rng }) => initMath(rng),
  actor: (state) => (state.phase === "open" && state.winner === null ? "both" : null),
  isLegal: isLegalAnswer,
  apply: (state, seat, action) => applyAnswer(state, seat, action),
  step: (state, { rng }) => stepMath(state, rng),
  outcome: outcomeOf,
  score: (state) => state.scores,
  view: viewOf,
};

export const quickMathCore = core;
export const quickMathMetadata = metadata;

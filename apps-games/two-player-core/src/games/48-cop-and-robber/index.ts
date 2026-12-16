import type { GameCore } from "../../match/types";
import { createChaseBot } from "./bot";
import { applyInput, initChase, isLegalInput, outcomeOf, scoreOf, viewOf } from "./rules";
import { stepChase } from "./step";
import type { ChaseAction, ChaseState, ChaseView } from "./types";

export { createChaseBot } from "./bot";
export * from "./constants";
export * from "./types";

/** Catalog metadata for game 48. */
export const metadata = {
  id: 48,
  slug: "cop-and-robber",
  name: "Cop and Robber",
  arch: "RP",
  minTouchPoints: 2,
  hasBot: true,
} as const;

/**
 * One scoring match holding two 25 s legs: one seat robs coins in the dark room while the other
 * chases with a flashlight, then the roles swap. More coins in total wins; equal totals draw.
 */
export const core: GameCore<ChaseState, ChaseAction, ChaseView> = {
  id: "48-cop-and-robber",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createChaseBot(),
  init: ({ rng, firstSeat }) => initChase(rng, firstSeat),
  actor: (state) => (state.result === null ? "both" : null),
  isLegal: isLegalInput,
  apply: (state, seat, action) => applyInput(state, seat, action),
  step: (state) => stepChase(state),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const copAndRobberCore = core;
export const copAndRobberMetadata = metadata;

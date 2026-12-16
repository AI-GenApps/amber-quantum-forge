import type { GameCore } from "../../match/types";
import { createCupBot } from "./bot";
import {
  applySwipe,
  initCup,
  isLegalSwipe,
  outcomeCup,
  scoreCup,
  stepCup,
  thrower,
  viewCup,
} from "./rules";
import type { CupAction, CupState, CupView } from "./types";

export * from "./bot";
export * from "./constants";
export * from "./layout";
export * from "./rules";
export * from "./toss";
export * from "./turns";
export * from "./types";

/** Catalog metadata for game 11. */
export const metadata = {
  id: 11,
  slug: "cup-toss",
  name: "Cup Toss",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Each seat swipes balls at its own six cups; first to clear them wins, with a one-cup tie-break
 * if both clear in the same pair of turns. Real time because the beat after a ball runs on steps;
 * `actor` is the seat that is throwing. One scoring round decides the match.
 */
export const core: GameCore<CupState, CupAction, CupView> = {
  id: "11-cup-toss",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createCupBot(),
  init: ({ firstSeat }) => initCup(firstSeat),
  actor: thrower,
  isLegal: isLegalSwipe,
  apply: (state, seat, action, context) => applySwipe(state, seat, action, context.rng),
  step: (state) => stepCup(state),
  outcome: outcomeCup,
  score: scoreCup,
  view: viewCup,
};

export const cupTossCore = core;
export const cupTossMetadata = metadata;

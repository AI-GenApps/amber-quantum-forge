import type { GameCore } from "../../match/types";
import { createBagBot } from "./bot";
import {
  applySwipe,
  initBag,
  isLegalSwipe,
  outcomeBag,
  scoreBag,
  stepBag,
  thrower,
  viewBag,
} from "./rules";
import type { BagAction, BagState, BagView } from "./types";

export * from "./board";
export * from "./bot";
export * from "./constants";
export * from "./rounds";
export * from "./rules";
export * from "./types";

/** Catalog metadata for game 60. */
export const metadata = {
  id: 60,
  slug: "bag-toss",
  name: "Bag Toss",
  arch: "AS",
  minTouchPoints: 1,
  hasBot: true,
} as const;

/**
 * Four bags each at one shared board with a hole: 3 points for a bag in the hole, 1 for a bag left
 * on it, only the net lead of a round counts, first to 11. Real time because bags slide on steps;
 * `actor` is the seat that is throwing. One scoring round decides the match.
 */
export const core: GameCore<BagState, BagAction, BagView> = {
  id: "60-bag-toss",
  kind: "realtime",
  match: { pointsToWin: 1, maxRounds: 1 },
  bot: createBagBot(),
  init: ({ firstSeat }) => initBag(firstSeat),
  actor: thrower,
  isLegal: isLegalSwipe,
  apply: (state, seat, action) => applySwipe(state, seat, action),
  step: (state, context) => stepBag(state, context.rng),
  outcome: outcomeBag,
  score: scoreBag,
  view: viewBag,
};

export const bagTossCore = core;
export const bagTossMetadata = metadata;

import type { GameCore } from "../../match/types";
import { createCashBot } from "./bot";
import {
  actorOf,
  applyCash,
  initCash,
  isLegalCash,
  outcomeOf,
  scoreOf,
  stepCash,
  viewOf,
} from "./rules";
import type { CashAction, CashState, CashView } from "./types";

export { createCashBot } from "./bot";
export * from "./constants";
export type { CashAction, CashEvent, CashState, CashView, Finger, Loot, LootView } from "./types";

/** Catalog metadata for game 105. */
export const metadata = {
  id: 105,
  slug: "cash-grab",
  name: "Cash Grab",
  arch: "RT",
  minTouchPoints: 4,
  hasBot: true,
} as const;

/**
 * Cash Grab: drag loot to your own safe with your fingers (a banknote needs two fingers on it),
 * and steal what the rival drops. A 30 s round is won on banked value; best of 3 rounds.
 */
export const core: GameCore<CashState, CashAction, CashView> = {
  id: "105-cash-grab",
  kind: "realtime",
  match: { pointsToWin: 2, maxRounds: 3 },
  bot: createCashBot(),
  init: ({ rng }) => initCash(rng),
  actor: actorOf,
  isLegal: isLegalCash,
  apply: (state, seat, action) => applyCash(state, seat, action),
  step: (state, { rng }) => stepCash(state, rng),
  outcome: outcomeOf,
  score: scoreOf,
  view: viewOf,
};

export const cashGrabCore = core;
export const cashGrabMetadata = metadata;
